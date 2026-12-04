// SPDX-License-Identifier: MPL-2.0
/**
 * Picker `mark-use` enforcement (plan 386 M2): matches `lolly check`
 * (`engine/src/design-house-rules.ts`) so marks restricted to other kinds of
 * communication are dimmed and refused in the asset picker for the active piece.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { brandSystemOf } from '../../../../engine/src/brand-system.ts';
import { communicationsOf, readCommunication } from '../../../../engine/src/communications.ts';
import { markUseParameters } from '../../../../engine/src/communication-rules.ts';
import { stripAssetModifiers } from '../../../../engine/src/asset-modifiers.ts';

export interface MarkUseRestriction {
  ruleId: string;
  label: string;
  only: string[];
  message: string;
}

export type MarkUseChecker = (assetId: string) => MarkUseRestriction | null;

/** Glob with one trailing `*`, matching `design-house-rules.ts`. */
export function markPatternMatches(pattern: string, value: string): boolean {
  return pattern.endsWith('*') ? value.startsWith(pattern.slice(0, -1)) : pattern === value;
}

/**
 * Return the active `mark-use` restriction when `assetId` is disallowed for
 * `communication`, or `null` when allowed (or when no kind is stated).
 */
export function checkMarkUseForPicker(
  doc: unknown,
  assetId: string,
  communication: string | null | undefined,
): MarkUseRestriction | null {
  const comm = readCommunication(communication);
  if (!comm) return null;
  const system = brandSystemOf(doc);
  if (!system) return null;
  const id = stripAssetModifiers(assetId);
  if (!id) return null;

  const commReading = communicationsOf(doc);
  const labels = new Map(
    (commReading.state === 'readable' ? commReading.communications : []).map(k => [k.id, k.label]),
  );

  for (const rule of system.rules) {
    if (rule.kind !== 'mark-use' || rule.review?.state !== 'approved') continue;
    const params = markUseParameters(rule.parameters);
    if (!params) continue;
    if (params.only.includes(comm)) continue;
    if (params.marks.some(pattern => markPatternMatches(pattern, id))) {
      const allowedNames = params.only.map(k => labels.get(k) ?? k);
      const message = allowedNames.length
        ? `Only for ${allowedNames.join(', ')}.`
        : 'Not allowed for this kind of communication.';
      return { ruleId: rule.id, label: rule.label, only: [...params.only], message };
    }
  }
  return null;
}

/** Show an inline refusal note on a dimmed picker card and announce the reason. */
export function showPickerCardError(
  pick: HTMLElement,
  message: string,
  announceFn: (msg: string, opts?: { assertive?: boolean }) => void,
): void {
  announceFn(message, { assertive: true });
  const cardEl = pick.closest<HTMLElement>('.asset-picker-card') ?? pick;
  cardEl.querySelector('.asset-picker-card-error')?.remove();
  const note = pick.ownerDocument.createElement('p');
  note.className = 'asset-picker-card-error';
  note.setAttribute('role', 'alert');
  note.style.cssText = 'margin:4px 0 0;font-size:11px;color:hsl(var(--destructive-text));text-align:center';
  note.textContent = message;
  cardEl.appendChild(note);
}

/** Apply fade-not-hide + `mark-use` dimming across all rendered picker cards. */
export function applyPickerCardCompatibility(opts: {
  root: ParentNode;
  hasTypeConstraint: boolean;
  acceptsRef(ref: unknown): boolean;
  lookupRef(id: string): { id: string } | undefined;
  markUseChecker: MarkUseChecker | null;
}): void {
  if (!opts.hasTypeConstraint && !opts.markUseChecker) return;
  for (const el of opts.root.querySelectorAll<HTMLElement>('[data-asset-id]')) {
    const id = el.dataset.assetId;
    const ref = id ? opts.lookupRef(id) : undefined;
    if (!ref) continue;
    const typeOk = !opts.hasTypeConstraint || opts.acceptsRef(ref);
    const markBlock = opts.markUseChecker ? opts.markUseChecker(ref.id) : null;
    const ok = typeOk && !markBlock;
    const cardEl = el.closest<HTMLElement>('.asset-picker-card') ?? el;
    cardEl.classList.toggle('is-incompatible', !ok);
    if (markBlock) { cardEl.dataset.markUseBlocked = '1'; cardEl.title = markBlock.message; }
    else delete cardEl.dataset.markUseBlocked;
    if (!ok) { el.setAttribute('aria-disabled', 'true'); cardEl.setAttribute('aria-disabled', 'true'); }
    else { el.removeAttribute('aria-disabled'); cardEl.removeAttribute('aria-disabled'); }
  }
}

/** Load a `mark-use` checker for the active design system and communication kind. */
export async function loadMarkUseChecker(
  host: Pick<HostV1, 'tokens'>,
  communication: string | null | undefined,
): Promise<MarkUseChecker | null> {
  const comm = readCommunication(communication);
  if (!comm) return null;
  try {
    const tokenApi = host.tokens as { raw?(): Promise<unknown>; snapshot?(): Promise<{ document: unknown }> } | undefined;
    const doc = tokenApi?.raw ? await tokenApi.raw() : tokenApi?.snapshot ? (await tokenApi.snapshot()).document : null;
    if (!doc) return null;
    const system = brandSystemOf(doc);
    if (!system) return null;
    const hasMarkUse = system.rules.some(
      rule => rule.kind === 'mark-use' && rule.review?.state === 'approved' && markUseParameters(rule.parameters),
    );
    if (!hasMarkUse) return null;
    return (assetId: string) => checkMarkUseForPicker(doc, assetId, comm);
  } catch {
    return null;
  }
}
