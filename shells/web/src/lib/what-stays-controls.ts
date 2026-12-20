// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 426 ("Protect what matters while exploring") action registration,
 * independent authoring rollback toggle, and shared constraint helpers.
 *
 * Registers Keep / protection actions directly onto Plan 424's shared
 * `ActionRegistry` so contextual controls, menus, keyboard shortcuts, and
 * local "How do I" help all read one canonical record per protection verb.
 * Disabling the authoring flag turns off NEW Keep authoring while validation
 * of saved constraints and inherited required rules remains active.
 */

import {
  collectDocumentConstraints,
  constraintKindLabel,
  meaningfulConstraintsForObject,
  type ConstrainedObject,
  type ConstraintSetV1,
  type KnownConstraintKind,
  type ProtectionConstraintV1,
} from '../../../../engine/src/what-stays.ts';
import { t } from '../i18n.ts';
import type {
  ActionAvailability,
  ActionContext,
  ActionRecord,
  ActionRegistry,
  SelectedItemSnapshot,
} from './action-registry.ts';

export const WHAT_STAYS_AUTHORING_FLAG_ID = 'what-stays-authoring' as const;
const FLAG_MIRROR_KEY = 'lolly:featureFlags';

let authoringMemoryOverride: boolean | null = null;

function resolveStorage(explicit?: Storage): Storage | null {
  if (explicit) return explicit;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** In-memory override for tests or controlled rollouts (null clears override). */
export function setWhatStaysAuthoringOverride(enabled: boolean | null): void {
  authoringMemoryOverride = enabled;
}

/**
 * Independent feature flag controlling NEW Keep authoring controls.
 * Defaults to ON. Turning this OFF disables new Keep authoring without ever
 * disabling validation for saved constraints or required policy rules.
 */
export function isWhatStaysAuthoringEnabled(storage?: Storage): boolean {
  if (authoringMemoryOverride !== null) return authoringMemoryOverride;
  try {
    const store = resolveStorage(storage);
    if (!store) return true;
    const raw = store.getItem(FLAG_MIRROR_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed[WHAT_STAYS_AUTHORING_FLAG_ID] === 'boolean') {
      return parsed[WHAT_STAYS_AUTHORING_FLAG_ID];
    }
  } catch {
    /* unreadable storage falls back to default ON */
  }
  return true;
}

/** Persist the independent authoring toggle to the feature-flag mirror. */
export function setWhatStaysAuthoringEnabled(enabled: boolean, storage?: Storage): void {
  try {
    const store = resolveStorage(storage);
    if (!store) return;
    const raw = store.getItem(FLAG_MIRROR_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    parsed[WHAT_STAYS_AUTHORING_FLAG_ID] = enabled;
    store.setItem(FLAG_MIRROR_KEY, JSON.stringify(parsed));
  } catch {
    /* storage blocked */
  }
}

/** Convert a contextual `SelectedItemSnapshot` into the shared engine `ConstrainedObject` shape. */
export function snapshotToConstrainedObject(item: SelectedItemSnapshot): ConstrainedObject {
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    role: item.role,
    locked: item.locked,
    hidden: item.hidden,
    x: item.x,
    y: item.y,
    w: item.w,
    h: item.h,
    text: item.text,
    ...(item.textStory ? { textStory: item.textStory } : {}),
    fontSize: item.fontSize,
    color: item.color,
    fg: item.color,
    fill: item.fill,
    imageSrc: item.imageSrc,
    naturalWidth: item.naturalWidth,
    naturalHeight: item.naturalHeight,
    fit: item.fit,
    imgpos: item.imgpos,
    imageFraming: item.imageFraming ?? null,
    ...(item.keepConstraints !== undefined ? { keepConstraints: item.keepConstraints } : {}),
  };
}

/** Read all document objects from `ctx` (full document when provided, else active selection). */
export function documentObjectsForContext(ctx: ActionContext): readonly ConstrainedObject[] {
  if (ctx.allObjects && ctx.allObjects.length > 0) return ctx.allObjects;
  return ctx.selection.map(snapshotToConstrainedObject);
}

/** Collect all active constraints (required rules before personal pins) for `ctx`. */
export function activeConstraintsForContext(ctx: ActionContext): ConstraintSetV1 {
  return collectDocumentConstraints(documentObjectsForContext(ctx), ctx.managedRules ?? []);
}

/** Return every constraint (required first, then personal) that applies to `objectId`. */
export function constraintsForObjectId(
  constraintSet: ConstraintSetV1,
  objectId: string,
): readonly ProtectionConstraintV1[] {
  return constraintSet.constraints.filter((c) => c.objectId === objectId);
}

/** Return the meaningful constraint kinds shared across all selected objects. */
export function meaningfulKindsForSelection(
  selection: readonly SelectedItemSnapshot[],
): readonly KnownConstraintKind[] {
  if (!selection.length) return [];
  let common = [...meaningfulConstraintsForObject(snapshotToConstrainedObject(selection[0]!))];
  for (let i = 1; i < selection.length; i++) {
    const next = new Set(meaningfulConstraintsForObject(snapshotToConstrainedObject(selection[i]!)));
    common = common.filter((k) => next.has(k));
  }
  return common;
}

function authoringEnabledForContext(ctx: ActionContext, storage?: Storage): boolean {
  if (ctx.whatStaysAuthoringEnabled === false) return false;
  if (ctx.whatStaysAuthoringEnabled === true) return true;
  return isWhatStaysAuthoringEnabled(storage);
}

function checkKeepAvailability(
  ctx: ActionContext,
  kind: KnownConstraintKind | null,
  storage?: Storage,
): ActionAvailability {
  if (ctx.surface === 'utility') {
    return {
      available: false,
      reason: t('Keep pins are available on Design objects.'),
      blockedBy: 'capability',
    };
  }
  if (!ctx.selection.length) {
    return {
      available: false,
      reason: t('Select an object on the canvas first.'),
      blockedBy: 'selection',
    };
  }
  if (ctx.canEdit === false) {
    return {
      available: false,
      reason: t('You have view-only access to this piece.'),
      blockedBy: 'capability',
    };
  }
  if (!authoringEnabledForContext(ctx, storage)) {
    return {
      available: false,
      reason: t('Adding new Keep pins is currently turned off. Saved rules are still checked.'),
      blockedBy: 'capability',
    };
  }
  if (kind !== null) {
    const meaningful = meaningfulKindsForSelection(ctx.selection);
    if (!meaningful.includes(kind)) {
      return {
        available: false,
        reason: t('"{prop}" does not apply to the selected item type.', {
          prop: constraintKindLabel(kind),
        }),
        blockedBy: 'conflict',
      };
    }
    const constraintSet = activeConstraintsForContext(ctx);
    const reqBlocking = ctx.selection
      .map((item) =>
        constraintSet.constraints.find(
          (c) => c.objectId === item.id && c.kind === kind && c.tier === 'required',
        ),
      )
      .find((c): c is ProtectionConstraintV1 => Boolean(c));
    if (reqBlocking) {
      const source = reqBlocking.authority?.source || t('Managed policy');
      const who = reqBlocking.authority?.whoMayChange || t('Policy owner');
      return {
        available: false,
        reason: t('Required by {source}. {who} may change this rule.', { source, who }),
        blockedBy: 'lock',
      };
    }
    if (!ctx.commands.toggleKeepConstraint) {
      return {
        available: false,
        reason: t('Keep controls are not connected here.'),
        blockedBy: 'capability',
      };
    }
  } else if (!ctx.commands.openKeepMenu && !ctx.commands.toggleKeepConstraint) {
    return {
      available: false,
      reason: t('Keep controls are not connected here.'),
      blockedBy: 'capability',
    };
  }
  return { available: true };
}

/**
 * Build Plan 426 protection action records for registration into the shared
 * Plan 424 `ActionRegistry`.
 */
export function buildWhatStaysActionRecords(opts: { storage?: Storage } = {}): readonly ActionRecord[] {
  const storage = opts.storage;
  const idsOf = (ctx: ActionContext): string[] => ctx.selection.map((item) => item.id);

  return [
    {
      id: 'keep-manage',
      scope: 'selection',
      alsoScopes: ['text', 'photo'],
      label: t('Keep'),
      effect: t('Choose what stays unchanged on this selection while exploring variations.'),
      group: 'contextual',
      icon: 'pin',
      keywords: ['keep', 'pin', 'protect', 'preserve', 'stay', 'constraint', 'lock'],
      phrases: [
        'keep this',
        'keep while exploring',
        'protect this item',
        'pin selection',
        'keep logo shape',
        'keep words unchanged',
      ],
      controlSelector: '[data-ctx-action="keep-manage"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => checkKeepAvailability(ctx, null, storage),
      run: (ctx) => {
        if (ctx.commands.openKeepMenu) {
          ctx.commands.openKeepMenu();
          return { applied: true, mutated: false };
        }
        const meaningful = meaningfulKindsForSelection(ctx.selection);
        if (meaningful[0] && ctx.commands.toggleKeepConstraint) {
          ctx.commands.toggleKeepConstraint(idsOf(ctx), meaningful[0]);
          return { applied: true, mutated: true };
        }
        return { applied: false };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'keep-words',
      scope: 'text',
      label: t('Keep words'),
      effect: t('Keep the exact wording unchanged while trying new layouts.'),
      group: 'detail',
      icon: 'pin',
      keywords: ['keep', 'words', 'text', 'legal', 'sentence', 'copy', 'pin', 'preserve'],
      phrases: ['keep words', 'keep text unchanged', 'protect legal line', 'preserve sentence'],
      controlSelector: '[data-ctx-action="keep-words"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => checkKeepAvailability(ctx, 'words', storage),
      run: (ctx) => {
        ctx.commands.toggleKeepConstraint?.(idsOf(ctx), 'words');
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'keep-proportions',
      scope: 'photo',
      alsoScopes: ['selection'],
      label: t('Keep proportions'),
      effect: t('Keep logo or image aspect ratio and shape unchanged while exploring.'),
      group: 'detail',
      icon: 'pin',
      keywords: ['keep', 'proportions', 'aspect', 'ratio', 'shape', 'logo', 'pin', 'preserve'],
      phrases: ['keep proportions', 'keep logo shape', 'lock aspect ratio', 'protect logo'],
      controlSelector: '[data-ctx-action="keep-proportions"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => checkKeepAvailability(ctx, 'proportions', storage),
      run: (ctx) => {
        ctx.commands.toggleKeepConstraint?.(idsOf(ctx), 'proportions');
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'keep-position',
      scope: 'selection',
      alsoScopes: ['text', 'photo'],
      label: t('Keep position'),
      effect: t('Pin this object in place while other items move around.'),
      group: 'detail',
      icon: 'pin',
      keywords: ['keep', 'position', 'place', 'pin', 'anchor', 'stay', 'move'],
      phrases: ['keep position', 'pin in place', 'do not move this', 'keep placement'],
      controlSelector: '[data-ctx-action="keep-position"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => checkKeepAvailability(ctx, 'position', storage),
      run: (ctx) => {
        ctx.commands.toggleKeepConstraint?.(idsOf(ctx), 'position');
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
    {
      id: 'keep-focal-subject',
      scope: 'photo',
      label: t('Keep focal subject'),
      effect: t('Keep the main subject of the photo visible across crops and variations.'),
      group: 'detail',
      icon: 'pin',
      keywords: ['keep', 'focal', 'subject', 'photo', 'crop', 'face', 'visible', 'pin'],
      phrases: ['keep focal subject', 'keep photo subject visible', 'protect face in crop'],
      controlSelector: '[data-ctx-action="keep-focal-subject"]',
      undoSemantics: 'reversible-toggle',
      availability: (ctx) => checkKeepAvailability(ctx, 'focal-subject', storage),
      run: (ctx) => {
        ctx.commands.toggleKeepConstraint?.(idsOf(ctx), 'focal-subject');
        return { applied: true, mutated: true };
      },
      undo: (ctx) => ctx.commands.undo?.(),
    },
  ];
}

/**
 * Register all Plan 426 Keep actions onto an existing Plan 424 `ActionRegistry`.
 * Returns an unregister cleanup function.
 */
export function registerWhatStaysActions(
  registry: ActionRegistry,
  opts: { storage?: Storage } = {},
): () => void {
  const unregisters = buildWhatStaysActionRecords(opts).map((rec) => registry.register(rec));
  return () => {
    for (const off of unregisters) off();
  };
}
