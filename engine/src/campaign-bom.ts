// SPDX-License-Identifier: MPL-2.0
/**
 * Campaign Bill of Materials (BOM) compiler, Variant Matrix expander, Schedule & Rights
 * preflight checker, bounded fallback auto-repair, Release Packet builder, and RFC-5545
 * `.ics` calendar serializer.
 *
 * Platform-agnostic (WebCrypto + pure TypeScript only; zero DOM, fs, or network imports).
 */

import {
  BOM_DEFAULT_MAX_CELLS,
  BOM_HARD_MAX_CELLS,
  RELEASE_PACKET_FORMAT,
  RELEASE_PACKET_VERSION,
  parseCampaignBomV1,
  parseScheduleEnvelopeV1,
  topologicalBomSteps,
  validateReleasePacketV1,
  type BomBindingV1,
  type BomFallbackRuleV1,
  type BomFormatV1,
  type BomStepV1,
  type BomUnitV1,
  type CampaignBomV1,
  type MatrixAxisEntryV1,
  type MatrixPredicateV1,
  type ReleasePacketMediaV1,
  type ReleasePacketV1,
  type ScheduleEnvelopeV1,
} from '@lolly-tools/core/campaign-bom-v1';
import { INTENT_SURFACES } from '@lolly-tools/core/intent-v1';
import type { ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import { sha256 } from './bytes.ts';
import { canonicalJson } from './canonical-json.ts';

const te = new TextEncoder();

async function digestJsonHex(value: unknown): Promise<string> {
  const bytes = await sha256(te.encode(canonicalJson(value)));
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += bytes[i]!.toString(16).padStart(2, '0');
  return hex;
}

export interface BomStepInputLink {
  input: string;
  stepId: string;
  ingredientKey: string;
  box?: string;
  property?: string;
}

export interface PlannedBomIngredient {
  ingredientKey: string;
  stepId: string;
  stepName: string;
  depth: number;
  toolId: string;
  format: BomFormatV1;
  width?: number;
  height?: number;
  unit?: BomUnitV1;
  dpi?: number;
  values: Record<string, unknown>;
  stepLinks: BomStepInputLink[];
  fingerprint: string;
}

export interface PlannedBomCell {
  cellCoordinate: string;
  filenameStem: string;
  rowIndex: number;
  rowId: string;
  stepId: string;
  stepName: string;
  depth: number;
  toolId: string;
  format: BomFormatV1;
  channel?: string;
  locale?: string;
  dir?: 'ltr' | 'rtl';
  colourway?: string;
  surface?: string;
  width?: number;
  height?: number;
  unit?: BomUnitV1;
  dpi?: number;
  communication?: string;
  axisCoordinates: Record<string, string>;
  fieldContext: Record<string, unknown>;
  values: Record<string, unknown>;
  stepLinks: BomStepInputLink[];
  fallbacks: BomFallbackRuleV1[];
  detachedFields: string[];
  utmUrl?: string;
  schedule?: ScheduleEnvelopeV1;
  fingerprint: string;
}

export interface ScheduleWindowFinding {
  code:
    | 'schedule.rights-expired'
    | 'schedule.rights-not-yet-valid'
    | 'schedule.partner-access-expired'
    | 'schedule.outside-campaign-window'
    | 'schedule.before-embargo';
  tone: 'error' | 'warn';
  message: string;
  assetId?: string;
  cellCoordinate: string;
}

export interface AssetRightsWindow {
  validFrom?: string;
  validUntil?: string;
  label?: string;
}

export interface CampaignColourwayWindow {
  id: string;
  label?: string;
  from?: string;
  to?: string;
}

export interface CheckScheduleWindowsOptions {
  assetRights?: Readonly<Record<string, AssetRightsWindow>>;
  partnerAccessEndsAt?: string;
  campaignWindows?: readonly CampaignColourwayWindow[];
  referencedAssets?: readonly string[];
}

export interface ExpandCampaignBomOptions {
  rows?: ReadonlyArray<Record<string, unknown>>;
  sizeSets?: readonly ResolvedSizeSetV1[];
  scheduleCheck?: Omit<CheckScheduleWindowsOptions, 'referencedAssets'>;
}

export interface ExpandedCampaignBomPlan {
  bomId: string;
  bomVersion: number;
  editionDigest: string;
  ingredients: PlannedBomIngredient[];
  cells: PlannedBomCell[];
  scheduleFindings: ScheduleWindowFinding[];
  suggestedColourways: Record<string, string>;
}

const SURFACE_MAP = new Map<string, { width: number; height: number; unit: BomUnitV1 }>(
  INTENT_SURFACES.map((spec) => [
    spec.id,
    { width: spec.width, height: spec.height, unit: spec.unit as BomUnitV1 },
  ]),
);

function sanitizeSlugPart(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

export function buildUtmUrl(
  baseRaw: unknown,
  params: { source?: string; medium?: string; campaign?: string; content?: string },
): string {
  const base = typeof baseRaw === 'string' ? baseRaw.trim() : '';
  if (!base) return '';
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error(`Invalid URL for UTM tagging: "${base}".`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Refusing non-HTTP URL scheme "${parsed.protocol}" in UTM binding.`);
  }
  if (params.source) parsed.searchParams.set('utm_source', params.source);
  if (params.medium) parsed.searchParams.set('utm_medium', params.medium);
  if (params.campaign) parsed.searchParams.set('utm_campaign', params.campaign);
  if (params.content) parsed.searchParams.set('utm_content', params.content);
  return parsed.toString();
}

function matchesPredicate(
  coords: Record<string, string | undefined>,
  axisCoords: Record<string, string>,
  pred: MatrixPredicateV1,
): boolean {
  for (const [k, expected] of Object.entries(pred)) {
    const cands = [axisCoords[k], coords[k]].filter((x): x is string => x !== undefined);
    if (!cands.length) return false;
    if (typeof expected === 'string') {
      if (!cands.includes(expected)) return false;
    } else if (!cands.some((c) => expected.includes(c))) {
      return false;
    }
  }
  return true;
}

function mergeSchedule(...parts: Array<ScheduleEnvelopeV1 | undefined>): ScheduleEnvelopeV1 | undefined {
  const merged: ScheduleEnvelopeV1 = {};
  let any = false;
  for (const p of parts) {
    if (!p) continue;
    for (const k of ['publishAt', 'timezone', 'embargoUntil', 'expiresAt', 'channel', 'destinationId', 'status'] as const) {
      if (p[k] !== undefined) {
        (merged as Record<string, unknown>)[k] = p[k];
        any = true;
      }
    }
  }
  return any ? merged : undefined;
}

function applyValueTarget(values: Record<string, unknown>, b: Pick<BomBindingV1, 'input' | 'box' | 'property'>, val: unknown): void {
  if (b.box && b.property) {
    const arr = Array.isArray(values[b.input]) ? (values[b.input] as Array<Record<string, unknown>>) : [];
    const found = arr.find((item) => item && typeof item === 'object' && item.id === b.box);
    if (found) {
      found[b.property] = structuredClone(val);
    } else {
      arr.push({ id: b.box, [b.property]: structuredClone(val) });
      values[b.input] = arr;
    }
  } else {
    values[b.input] = structuredClone(val);
  }
}

interface SurfaceTarget {
  surfaceId?: string;
  width?: number;
  height?: number;
  unit?: BomUnitV1;
  dpi?: number;
}

function resolveStepSurfaces(
  step: BomStepV1,
  axisSurface: SurfaceTarget,
  sizeSets: readonly ResolvedSizeSetV1[],
): SurfaceTarget[] {
  if (axisSurface.surfaceId || axisSurface.width || axisSurface.height) {
    const known = axisSurface.surfaceId ? SURFACE_MAP.get(axisSurface.surfaceId) : undefined;
    return [{
      surfaceId: axisSurface.surfaceId,
      width: axisSurface.width ?? step.width ?? known?.width,
      height: axisSurface.height ?? step.height ?? known?.height,
      unit: axisSurface.unit ?? step.unit ?? known?.unit,
      dpi: axisSurface.dpi ?? step.dpi,
    }];
  }
  if (step.sizeSet) {
    const set = sizeSets.find((s) => s.id === step.sizeSet);
    if (!set) throw new Error(`Step "${step.id}" references unknown sizeSet "${step.sizeSet}".`);
    return set.sizes.map((entry) => ({
      surfaceId: entry.id,
      width: entry.width,
      height: entry.height,
      unit: entry.unit as BomUnitV1,
      dpi: entry.dpi ?? step.dpi,
    }));
  }
  if (step.surfaces?.length) {
    return step.surfaces.map((sid) => {
      const known = SURFACE_MAP.get(sid);
      if (!known) throw new Error(`Step "${step.id}" references unknown surface "${sid}".`);
      return {
        surfaceId: sid,
        width: known.width,
        height: known.height,
        unit: known.unit,
        dpi: step.dpi,
      };
    });
  }
  return [{
    width: step.width,
    height: step.height,
    unit: step.unit,
    dpi: step.dpi,
  }];
}

function collectAssetIdsFromValues(values: Record<string, unknown>, fields: CampaignBomV1['fields']): string[] {
  const assetFields = new Set(fields.filter((f) => f.type === 'asset').map((f) => f.id));
  const out = new Set<string>();
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === 'string' && v.trim()) {
      if (assetFields.has(k) || v.startsWith('inst/') || v.startsWith('ext/') || /^[a-z0-9_-]+\/[a-z0-9_/-]+$/i.test(v)) {
        if (!/^https?:\/\//i.test(v)) out.add(v.trim());
      }
    } else if (v && typeof v === 'object' && !Array.isArray(v) && typeof (v as { id?: unknown }).id === 'string') {
      out.add(((v as { id: string }).id).trim());
    }
  }
  return [...out];
}

export function checkScheduleWindows(
  cell: Pick<PlannedBomCell, 'cellCoordinate' | 'colourway' | 'schedule' | 'values' | 'fieldContext'>,
  bomFields: CampaignBomV1['fields'],
  opts: CheckScheduleWindowsOptions = {},
): { findings: ScheduleWindowFinding[]; suggestedColourway?: string } {
  const findings: ScheduleWindowFinding[] = [];
  const sched = cell.schedule;
  if (!sched?.publishAt) return { findings };

  const pubMs = Date.parse(sched.publishAt);
  if (Number.isNaN(pubMs)) return { findings };
  const expMs = sched.expiresAt ? Date.parse(sched.expiresAt) : undefined;
  const embMs = sched.embargoUntil ? Date.parse(sched.embargoUntil) : undefined;

  if (embMs !== undefined && !Number.isNaN(embMs) && pubMs < embMs) {
    findings.push({
      code: 'schedule.before-embargo',
      tone: 'error',
      cellCoordinate: cell.cellCoordinate,
      message: `Scheduled publish time (${sched.publishAt}) precedes embargo (${sched.embargoUntil}).`,
    });
  }

  if (opts.partnerAccessEndsAt) {
    const partnerEndMs = Date.parse(opts.partnerAccessEndsAt);
    if (!Number.isNaN(partnerEndMs) && pubMs > partnerEndMs) {
      findings.push({
        code: 'schedule.partner-access-expired',
        tone: 'error',
        cellCoordinate: cell.cellCoordinate,
        message: `Scheduled publish time (${sched.publishAt}) is after partner access ends (${opts.partnerAccessEndsAt}).`,
      });
    }
  }

  const assets = opts.referencedAssets ?? [
    ...collectAssetIdsFromValues(cell.fieldContext, bomFields),
    ...collectAssetIdsFromValues(cell.values, bomFields),
  ];
  if (opts.assetRights) {
    for (const assetId of new Set(assets)) {
      const right = opts.assetRights[assetId];
      if (!right) continue;
      const name = right.label ? `${right.label} (${assetId})` : assetId;
      if (right.validFrom) {
        const fromMs = Date.parse(right.validFrom);
        if (!Number.isNaN(fromMs) && pubMs < fromMs) {
          findings.push({
            code: 'schedule.rights-not-yet-valid',
            tone: 'error',
            assetId,
            cellCoordinate: cell.cellCoordinate,
            message: `Asset "${name}" is not licensed until ${right.validFrom} (scheduled for ${sched.publishAt}).`,
          });
        }
      }
      if (right.validUntil) {
        const untilMs = Date.parse(right.validUntil);
        if (!Number.isNaN(untilMs)) {
          if (pubMs > untilMs || (expMs !== undefined && !Number.isNaN(expMs) && expMs > untilMs)) {
            findings.push({
              code: 'schedule.rights-expired',
              tone: 'error',
              assetId,
              cellCoordinate: cell.cellCoordinate,
              message: `Asset "${name}" licence expires ${right.validUntil}, before the scheduled campaign window ends.`,
            });
          }
        }
      }
    }
  }

  let suggestedColourway: string | undefined;
  if (opts.campaignWindows?.length) {
    if (cell.colourway) {
      const cw = opts.campaignWindows.find((w) => w.id === cell.colourway);
      if (cw) {
        const fromMs = cw.from ? Date.parse(cw.from) : undefined;
        const toMs = cw.to ? Date.parse(cw.to) : undefined;
        if ((fromMs !== undefined && !Number.isNaN(fromMs) && pubMs < fromMs) || (toMs !== undefined && !Number.isNaN(toMs) && pubMs > toMs)) {
          findings.push({
            code: 'schedule.outside-campaign-window',
            tone: 'warn',
            cellCoordinate: cell.cellCoordinate,
            message: `Campaign colourway "${cw.label ?? cw.id}" applies ${cw.from ?? 'start'}..${cw.to ?? 'end'}, outside ${sched.publishAt}.`,
          });
        }
      }
    } else {
      const matching = opts.campaignWindows.find((cw) => {
        const fromMs = cw.from ? Date.parse(cw.from) : undefined;
        const toMs = cw.to ? Date.parse(cw.to) : undefined;
        return (fromMs === undefined || pubMs >= fromMs) && (toMs === undefined || pubMs <= toMs);
      });
      if (matching) suggestedColourway = matching.id;
    }
  }

  return {
    findings,
    ...(suggestedColourway ? { suggestedColourway } : {}),
  };
}

export async function expandCampaignBom(
  rawBom: CampaignBomV1,
  opts: ExpandCampaignBomOptions = {},
): Promise<ExpandedCampaignBomPlan> {
  const bom = parseCampaignBomV1(rawBom);
  const topo = topologicalBomSteps(bom.steps);
  const maxCells = Math.min(bom.matrix?.maxCells ?? BOM_DEFAULT_MAX_CELLS, BOM_HARD_MAX_CELLS);

  const defaultFields: Record<string, unknown> = {};
  for (const f of bom.fields) {
    if (f.default !== undefined) defaultFields[f.id] = f.default;
  }

  const inputRows: ReadonlyArray<Record<string, unknown>> = opts.rows?.length
    ? opts.rows
    : [{}];

  const axes = bom.matrix?.axes ?? [];
  interface AxisTuple {
    coords: Record<string, string>;
    entries: MatrixAxisEntryV1[];
  }
  let axisTuples: AxisTuple[] = [{ coords: {}, entries: [] }];
  for (const ax of axes) {
    const next: AxisTuple[] = [];
    for (const prefix of axisTuples) {
      for (const ent of ax.entries) {
        next.push({
          coords: { ...prefix.coords, [ax.id]: ent.id },
          entries: [...prefix.entries, ent],
        });
      }
    }
    axisTuples = next;
  }

  const ingredientsMap = new Map<string, PlannedBomIngredient>();
  const cells: PlannedBomCell[] = [];
  const scheduleFindings: ScheduleWindowFinding[] = [];
  const suggestedColourways: Record<string, string> = {};

  const editionDigest = await digestJsonHex({
    bom,
    rows: inputRows,
    sizeSets: opts.sizeSets ?? [],
  });

  for (let rIdx = 0; rIdx < inputRows.length; rIdx++) {
    const rawRow = inputRows[rIdx]!;
    const rowId = typeof rawRow.id === 'string' && rawRow.id.trim()
      ? sanitizeSlugPart(rawRow.id.trim())
      : `row-${rIdx + 1}`;
    const rowSchedule = rawRow.schedule && typeof rawRow.schedule === 'object'
      ? parseScheduleEnvelopeV1(rawRow.schedule, `rows[${rIdx}].schedule`)
      : typeof rawRow.publishAt === 'string'
        ? parseScheduleEnvelopeV1({
            publishAt: rawRow.publishAt,
            ...(typeof rawRow.expiresAt === 'string' ? { expiresAt: rawRow.expiresAt } : {}),
            ...(typeof rawRow.embargoUntil === 'string' ? { embargoUntil: rawRow.embargoUntil } : {}),
            ...(typeof rawRow.channel === 'string' ? { channel: rawRow.channel } : {}),
            ...(typeof rawRow.status === 'string' ? { status: rawRow.status } : {}),
          }, `rows[${rIdx}]`)
        : undefined;

    for (const tuple of axisTuples) {
      const fieldContext: Record<string, unknown> = { ...defaultFields, ...rawRow };
      let locale: string | undefined = typeof rawRow.locale === 'string' ? rawRow.locale : undefined;
      let dir: 'ltr' | 'rtl' | undefined = rawRow.dir === 'rtl' || rawRow.dir === 'ltr' ? rawRow.dir : undefined;
      let colourway: string | undefined = typeof rawRow.colourway === 'string' ? rawRow.colourway : undefined;
      let axisFormat: BomFormatV1 | undefined;
      let axisChannel: string | undefined;
      let axisSurface: SurfaceTarget = {};
      const axisSchedules: Array<ScheduleEnvelopeV1 | undefined> = [];

      for (const ent of tuple.entries) {
        if (ent.values) Object.assign(fieldContext, ent.values);
        if (ent.locale) locale = ent.locale;
        if (ent.dir) dir = ent.dir;
        if (ent.colourway) colourway = ent.colourway;
        if (ent.format) axisFormat = ent.format;
        if (ent.channel) axisChannel = ent.channel;
        if (ent.surface || ent.width || ent.height) {
          axisSurface = {
            surfaceId: ent.surface ?? ent.id,
            width: ent.width,
            height: ent.height,
            unit: ent.unit,
            dpi: ent.dpi,
          };
        }
        axisSchedules.push(ent.schedule);
      }

      for (const f of bom.fields) {
        const val = fieldContext[f.id];
        if (f.required && (val === undefined || val === null || String(val).trim() === '')) {
          throw new Error(`Missing required BOM field "${f.id}" (${f.label}) at ${rowId}.`);
        }
      }

      // Resolve ingredients for this (row, axisTuple) in topological order before deliverables
      const resolvedIngredientKeys = new Map<string, string>();

      for (const { step, depth } of topo) {
        if (step.role === 'ingredient') {
          const values: Record<string, unknown> = structuredClone(step.values ?? {});
          const stepLinks: BomStepInputLink[] = [];
          const effChannel = step.channel ?? axisChannel;
          for (const b of step.bindings ?? []) {
            if ('$field' in b.from) {
              const v = fieldContext[b.from.$field];
              if (v !== undefined) applyValueTarget(values, b, v);
            } else if ('$axis' in b.from) {
              const v = tuple.coords[b.from.$axis];
              if (v !== undefined) applyValueTarget(values, b, v);
            } else if ('$utm' in b.from) {
              const u = b.from.$utm;
              const tagged = buildUtmUrl(fieldContext[u.field], {
                source: u.source ?? effChannel ?? 'lolly',
                medium: u.medium,
                campaign: u.campaign ?? bom.id,
                content: u.content,
              });
              if (tagged) applyValueTarget(values, b, tagged);
            } else if ('$step' in b.from) {
              const upKey = resolvedIngredientKeys.get(b.from.$step);
              if (!upKey) throw new Error(`Unresolved upstream ingredient "${b.from.$step}" on "${step.id}".`);
              stepLinks.push({
                input: b.input,
                stepId: b.from.$step,
                ingredientKey: upKey,
                ...(b.box ? { box: b.box, property: b.property } : {}),
              });
            }
          }
          const fp = await digestJsonHex({
            bomId: bom.id,
            stepId: step.id,
            toolId: step.toolId,
            format: step.format,
            width: step.width,
            height: step.height,
            unit: step.unit,
            dpi: step.dpi,
            colourway,
            locale,
            values,
            stepLinks,
          });
          const ingredientKey = `${step.id}-${fp.slice(0, 12)}`;
          resolvedIngredientKeys.set(step.id, ingredientKey);
          if (!ingredientsMap.has(ingredientKey)) {
            ingredientsMap.set(ingredientKey, {
              ingredientKey,
              stepId: step.id,
              stepName: step.name,
              depth,
              toolId: step.toolId,
              format: step.format,
              ...(step.width !== undefined ? { width: step.width } : {}),
              ...(step.height !== undefined ? { height: step.height } : {}),
              ...(step.unit !== undefined ? { unit: step.unit } : {}),
              ...(step.dpi !== undefined ? { dpi: step.dpi } : {}),
              values,
              stepLinks,
              fingerprint: fp,
            });
          }
          continue;
        }

        // Deliverable step: fan out over step surfaces
        const axisProvidedSurface = Boolean(axisSurface.surfaceId || axisSurface.width || axisSurface.height);
        const surfaces = resolveStepSurfaces(step, axisSurface, opts.sizeSets ?? []);
        for (const surf of surfaces) {
          const effFormat = axisFormat ?? step.format;
          const effChannel = step.channel ?? axisChannel ?? step.schedule?.channel ?? bom.schedule?.channel;
          const predBag: Record<string, string | undefined> = {
            ...tuple.coords,
            rowId,
            step: step.id,
            stepId: step.id,
            toolId: step.toolId,
            format: effFormat,
            channel: effChannel,
            locale,
            dir,
            colourway,
            surface: surf.surfaceId,
          };
          if (bom.matrix?.include?.length && !bom.matrix.include.some((p) => matchesPredicate(predBag, tuple.coords, p))) {
            continue;
          }
          if (bom.matrix?.exclude?.some((p) => matchesPredicate(predBag, tuple.coords, p))) {
            continue;
          }

          const coordParts = [
            rowId,
            ...axes.map((ax) => tuple.coords[ax.id]!),
            ...(!axisProvidedSurface && surf.surfaceId ? [surf.surfaceId] : []),
            step.id,
          ];
          const cellCoordinate = coordParts.join('/');
          if (cells.length >= maxCells) {
            throw new Error(`Campaign BOM expansion exceeds maxCells limit (${maxCells}). Narrow matrix axes or increase matrix.maxCells.`);
          }

          const values: Record<string, unknown> = structuredClone(step.values ?? {});
          const stepLinks: BomStepInputLink[] = [];
          let utmUrl: string | undefined;

          for (const b of step.bindings ?? []) {
            if ('$field' in b.from) {
              const v = fieldContext[b.from.$field];
              if (v !== undefined) applyValueTarget(values, b, v);
            } else if ('$axis' in b.from) {
              const v = tuple.coords[b.from.$axis];
              if (v !== undefined) applyValueTarget(values, b, v);
            } else if ('$utm' in b.from) {
              const u = b.from.$utm;
              const tagged = buildUtmUrl(fieldContext[u.field], {
                source: u.source ?? effChannel ?? 'lolly',
                medium: u.medium,
                campaign: u.campaign ?? bom.id,
                content: u.content ?? cellCoordinate,
              });
              if (tagged) {
                utmUrl = tagged;
                applyValueTarget(values, b, tagged);
              }
            } else if ('$step' in b.from) {
              const upKey = resolvedIngredientKeys.get(b.from.$step);
              if (!upKey) throw new Error(`Unresolved upstream ingredient "${b.from.$step}" on "${step.id}".`);
              stepLinks.push({
                input: b.input,
                stepId: b.from.$step,
                ingredientKey: upKey,
                ...(b.box ? { box: b.box, property: b.property } : {}),
              });
            }
          }

          // Detached cell-level overrides
          const detachedFields: string[] = [];
          const cellPatch = bom.patches?.[cellCoordinate];
          if (cellPatch) {
            for (const [pk, pv] of Object.entries(cellPatch)) {
              values[pk] = structuredClone(pv);
              detachedFields.push(pk);
            }
          }

          const schedule = mergeSchedule(bom.schedule, ...axisSchedules, rowSchedule, step.schedule, effChannel ? { channel: effChannel } : undefined);
          const fp = await digestJsonHex({
            bomId: bom.id,
            bomVersion: bom.version,
            designSystem: bom.designSystem,
            communication: bom.communication,
            cellCoordinate,
            toolId: step.toolId,
            format: effFormat,
            width: surf.width,
            height: surf.height,
            unit: surf.unit,
            dpi: surf.dpi,
            locale,
            dir,
            colourway,
            values,
            stepLinks: stepLinks.map((l) => ({
              ...l,
              upstreamFingerprint: ingredientsMap.get(l.ingredientKey)?.fingerprint,
            })),
          });

          const cell: PlannedBomCell = {
            cellCoordinate,
            filenameStem: coordParts.map(sanitizeSlugPart).join('-'),
            rowIndex: rIdx,
            rowId,
            stepId: step.id,
            stepName: step.name,
            depth,
            toolId: step.toolId,
            format: effFormat,
            ...(effChannel ? { channel: effChannel } : {}),
            ...(locale ? { locale } : {}),
            ...(dir ? { dir } : {}),
            ...(colourway ? { colourway } : {}),
            ...(surf.surfaceId ? { surface: surf.surfaceId } : {}),
            ...(surf.width !== undefined ? { width: surf.width } : {}),
            ...(surf.height !== undefined ? { height: surf.height } : {}),
            ...(surf.unit !== undefined ? { unit: surf.unit } : {}),
            ...(surf.dpi !== undefined ? { dpi: surf.dpi } : {}),
            ...(bom.communication ? { communication: bom.communication } : {}),
            axisCoordinates: { ...tuple.coords },
            fieldContext,
            values,
            stepLinks,
            fallbacks: step.fallbacks ?? [],
            detachedFields,
            ...(utmUrl ? { utmUrl } : {}),
            ...(schedule ? { schedule } : {}),
            fingerprint: fp,
          };
          cells.push(cell);

          if (cell.schedule?.publishAt) {
            const upstreamAssets = stepLinks.flatMap((l) => {
              const ing = ingredientsMap.get(l.ingredientKey);
              return ing ? collectAssetIdsFromValues(ing.values, bom.fields) : [];
            });
            const referencedAssets = [
              ...collectAssetIdsFromValues(fieldContext, bom.fields),
              ...collectAssetIdsFromValues(values, bom.fields),
              ...upstreamAssets,
            ];
            const res = checkScheduleWindows(cell, bom.fields, {
              ...opts.scheduleCheck,
              referencedAssets,
            });
            scheduleFindings.push(...res.findings);
            if (res.suggestedColourway) suggestedColourways[cell.cellCoordinate] = res.suggestedColourway;
          }
        }
      }
    }
  }

  // Retain only ingredients transitively referenced by surviving deliverable cells.
  const liveKeys = new Set<string>();
  const queue = cells.flatMap((c) => c.stepLinks.map((l) => l.ingredientKey));
  while (queue.length > 0) {
    const k = queue.pop()!;
    if (liveKeys.has(k)) continue;
    liveKeys.add(k);
    const ing = ingredientsMap.get(k);
    if (ing) {
      for (const l of ing.stepLinks) queue.push(l.ingredientKey);
    }
  }
  const ingredients = [...ingredientsMap.values()].filter((ing) => liveKeys.has(ing.ingredientKey));

  return {
    bomId: bom.id,
    bomVersion: bom.version,
    editionDigest,
    ingredients,
    cells,
    scheduleFindings,
    suggestedColourways,
  };
}

export interface BomCheckFinding {
  code: string;
  tone: 'error' | 'warn' | 'note';
  message?: string;
}

/**
 * Bounded auto-repair across a cell's declared `fallbacks` (at most 8 total evaluations).
 * Adopts a candidate only when it strictly lowers `(errors * 1000 + warnings)` without
 * increasing errors. Never touches detached fields.
 */
export async function applyBomFallbacks(
  cell: PlannedBomCell,
  initialFindings: readonly BomCheckFinding[],
  evaluate: (values: Record<string, unknown>) => Promise<readonly BomCheckFinding[]> | readonly BomCheckFinding[],
): Promise<{
  values: Record<string, unknown>;
  findings: readonly BomCheckFinding[];
  autoRepairs: Array<{ input: string; chosen: string | number }>;
}> {
  const score = (list: readonly BomCheckFinding[]) => ({
    errors: list.filter((f) => f.tone === 'error').length,
    warns: list.filter((f) => f.tone === 'warn').length,
  });
  let currentValues = structuredClone(cell.values);
  let currentFindings = initialFindings;
  let curScore = score(currentFindings);
  const autoRepairs: Array<{ input: string; chosen: string | number }> = [];
  if (curScore.errors === 0 && curScore.warns === 0) {
    return { values: currentValues, findings: currentFindings, autoRepairs };
  }

  let budget = 8;
  const detached = new Set(cell.detachedFields);

  for (const rule of cell.fallbacks) {
    if (budget <= 0) break;
    if (detached.has(rule.input)) continue;
    if (rule.onFinding && !currentFindings.some((f) => f.code === rule.onFinding || f.code.includes(rule.onFinding!))) {
      continue;
    }
    for (const rawCand of rule.candidates) {
      if (budget <= 0) break;
      const resolved = typeof rawCand === 'object' && rawCand !== null && '$field' in rawCand
        ? cell.fieldContext[rawCand.$field]
        : rawCand;
      if (typeof resolved !== 'string' && typeof resolved !== 'number') continue;
      if (resolved === '' || currentValues[rule.input] === resolved) continue;
      budget--;
      const candidateValues = { ...currentValues, [rule.input]: resolved };
      const nextFindings = await evaluate(candidateValues);
      const nextScore = score(nextFindings);
      const improved = nextScore.errors < curScore.errors
        || (nextScore.errors === curScore.errors && nextScore.warns < curScore.warns);
      if (improved) {
        currentValues = candidateValues;
        currentFindings = nextFindings;
        curScore = nextScore;
        autoRepairs.push({ input: rule.input, chosen: resolved });
        break;
      }
    }
    if (curScore.errors === 0 && curScore.warns === 0) break;
  }

  return { values: currentValues, findings: currentFindings, autoRepairs };
}

export function synthesizeAltText(values: Record<string, unknown>, fieldContext: Record<string, unknown>, fallbackTitle?: string): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  const tryPush = (v: unknown) => {
    if (typeof v !== 'string') return;
    const clean = v.replace(/\s+/g, ' ').trim();
    if (!clean || clean.length > 240 || /^https?:\/\//i.test(clean) || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    parts.push(clean);
  };
  for (const key of ['altText', 'headline', 'title', 'subtitle', 'subhead', 'speaker', 'quote', 'cta', 'ctaLabel']) {
    tryPush(values[key]);
    tryPush(fieldContext[key]);
    if (parts.length >= 3) break;
  }
  if (!parts.length && fallbackTitle) tryPush(fallbackTitle);
  return parts.join('. ').slice(0, 300);
}

export function deriveReleasePacket(
  plan: Pick<ExpandedCampaignBomPlan, 'bomId' | 'bomVersion' | 'editionDigest'>,
  cell: PlannedBomCell,
  media: ReleasePacketMediaV1,
  opts: {
    designSystemRevision?: string;
    ingredientStepDigests?: Record<string, string>;
    autoRepairs?: Array<{ input: string; chosen: string | number }>;
    rightsValidUntil?: string;
    preflightStatus?: 'clean' | 'warn' | 'error';
    approvedBy?: string;
    approvalId?: string;
  } = {},
): ReleasePacketV1 {
  const str = (k: string): string | undefined => {
    const v = cell.values[k] ?? cell.fieldContext[k];
    return typeof v === 'string' && v.trim() ? v.trim() : undefined;
  };
  const altText = str('altText') ?? synthesizeAltText(cell.values, cell.fieldContext, cell.stepName);
  const rawTags = cell.fieldContext.hashtags ?? cell.values.hashtags;
  const hashtags = Array.isArray(rawTags)
    ? rawTags.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : typeof rawTags === 'string' && rawTags.trim()
      ? rawTags.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)
      : undefined;
  const utmUrl = cell.utmUrl ?? str('utmUrl') ?? str('ctaUrl') ?? str('url');

  const packet: ReleasePacketV1 = {
    schema: RELEASE_PACKET_FORMAT,
    version: RELEASE_PACKET_VERSION,
    bomId: plan.bomId,
    bomVersion: plan.bomVersion,
    editionDigest: plan.editionDigest,
    cellCoordinate: cell.cellCoordinate,
    stepId: cell.stepId,
    toolId: cell.toolId,
    ...(cell.channel ? { channel: cell.channel } : {}),
    ...(cell.locale ? { locale: cell.locale } : {}),
    ...(cell.dir ? { dir: cell.dir } : {}),
    ...(cell.colourway ? { colourway: cell.colourway } : {}),
    ...(cell.communication ? { communicationKind: cell.communication } : {}),
    media,
    editorial: {
      ...(str('title') ?? str('headline') ? { title: str('title') ?? str('headline') } : {}),
      ...(str('postCopy') ?? str('caption') ?? str('body') ? { postCopy: str('postCopy') ?? str('caption') ?? str('body') } : {}),
      ...(altText ? { altText } : {}),
      ...(str('ctaLabel') ?? str('cta') ? { ctaLabel: str('ctaLabel') ?? str('cta') } : {}),
      ...(utmUrl && /^https?:\/\//i.test(utmUrl) ? { utmUrl } : {}),
      ...(hashtags?.length ? { hashtags } : {}),
    },
    ...(cell.schedule ? { schedule: cell.schedule } : {}),
    governance: {
      ...(opts.designSystemRevision ? { designSystemRevision: opts.designSystemRevision } : {}),
      ...(opts.ingredientStepDigests && Object.keys(opts.ingredientStepDigests).length ? { ingredientStepDigests: opts.ingredientStepDigests } : {}),
      ...(opts.autoRepairs?.length ? { autoRepairs: opts.autoRepairs } : {}),
      ...(opts.rightsValidUntil ? { rightsValidUntil: opts.rightsValidUntil } : {}),
      preflightStatus: opts.preflightStatus ?? 'clean',
      ...(opts.approvedBy ? { approvedBy: opts.approvedBy } : {}),
      ...(opts.approvalId ? { approvalId: opts.approvalId } : {}),
    },
  };
  return validateReleasePacketV1(packet);
}

function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const bytes = te.encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let curBytes = 0;
  const limit = () => (parts.length === 0 ? 75 : 74);
  for (const ch of line) {
    const chLen = te.encode(ch).length;
    if (curBytes + chLen > limit() && cur.length > 0) {
      parts.push(parts.length === 0 ? cur : ` ${cur}`);
      cur = ch;
      curBytes = chLen;
    } else {
      cur += ch;
      curBytes += chLen;
    }
  }
  if (cur.length > 0) parts.push(parts.length === 0 ? cur : ` ${cur}`);
  return parts.join('\r\n');
}

function toIcsUtcStamp(iso: string): { value: string; dateOnly: boolean } | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return { value: iso.replace(/-/g, ''), dateOnly: true };
  }
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    value: `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`,
    dateOnly: false,
  };
}

export interface CampaignIcsEntry {
  uid: string;
  title: string;
  publishAt: string;
  durationMinutes?: number;
  channel?: string;
  locale?: string;
  status?: ScheduleEnvelopeV1['status'];
  description?: string;
  url?: string;
}

export function formatCampaignIcs(
  entries: readonly CampaignIcsEntry[],
  opts: { calendarName?: string; prodId?: string; nowIso?: string } = {},
): string {
  const stamp = toIcsUtcStamp(opts.nowIso ?? new Date().toISOString())?.value ?? '20261206T000000Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${escapeIcsText(opts.prodId ?? '-//Lolly//Campaign Schedule 1.0//EN')}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(opts.calendarName ?? 'Lolly Campaign Schedule')}`,
  ];

  for (const item of entries) {
    const start = toIcsUtcStamp(item.publishAt);
    if (!start) continue;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(item.uid)}@lolly.tools`);
    lines.push(`DTSTAMP:${stamp}`);
    if (start.dateOnly) {
      lines.push(`DTSTART;VALUE=DATE:${start.value}`);
    } else {
      lines.push(`DTSTART:${start.value}`);
      const durMs = Math.max(15, item.durationMinutes ?? 30) * 60_000;
      const endIso = new Date(Date.parse(item.publishAt) + durMs).toISOString();
      const end = toIcsUtcStamp(endIso);
      if (end) lines.push(`DTEND:${end.value}`);
    }
    const prefix = [item.channel?.toUpperCase(), item.locale].filter(Boolean).join(' · ');
    const summary = prefix ? `[${prefix}] ${item.title}` : item.title;
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    if (item.description) lines.push(`DESCRIPTION:${escapeIcsText(item.description)}`);
    if (item.url && /^https?:\/\//i.test(item.url)) lines.push(`URL:${item.url}`);
    const cats = [item.channel, item.locale, item.status].filter((x): x is string => !!x);
    if (cats.length) lines.push(`CATEGORIES:${cats.map(escapeIcsText).join(',')}`);
    const icsStatus = item.status === 'withdrawn'
      ? 'CANCELLED'
      : item.status === 'approved' || item.status === 'scheduled' || item.status === 'published'
        ? 'CONFIRMED'
        : 'TENTATIVE';
    lines.push(`STATUS:${icsStatus}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
