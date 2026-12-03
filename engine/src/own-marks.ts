// SPDX-License-Identifier: MPL-2.0
/**
 * A design system's own marks against its own mark rules (plan 381), measured the way a
 * partner's marks are measured against a kit (`checkMarkSet`, partner-kit-check.ts). The
 * rules are `readMarkRules`'s (mark-rules.ts). A finding is a review and blocks nothing.
 */
import type { PartnerKitRulesV1, PartnerKitTreatmentV1 } from '@lolly-tools/core/partner-kit-v1';
import { readDesignSystemIdentity } from './design-system.ts';
import { MARK_RULE_FIELDS, ownLogoSlots, readMarkRules, rulesFor, slotTreatment } from './mark-rules.ts';
import { checkMarkSet, type GuestMarkMeasure, type GuestMarkReport } from './partner-kit-check.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { printableText } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);

export interface OwnMarkReport extends GuestMarkReport {
  /** The design system's name, as the sentences give the name. */
  label: string;
}

/**
 * Measure a Design document's own marks against the design system's mark rules. A mark is an
 * image layer whose asset fills one of the system's logo slots. A logo is held to the rules
 * of the first identity that holds it and, within that, of the first form it fills; its
 * slots say which treatments it is drawn in. Null when the document states no mark rules for
 * any of its logos. `measure.guestLogoIds` gives a partner's marks on the same piece, which
 * never count as a background either.
 */
export function checkOwnMarks(boxes: unknown, doc: unknown, measure: GuestMarkMeasure & { theme?: string; label?: string } = {}): OwnMarkReport | null {
  const { marks } = readMarkRules(doc);
  if (!Object.keys(marks).length) return null;
  const slots = ownLogoSlots(doc, measure.theme ? { theme: measure.theme } : {});
  const rulesById = new Map<string, PartnerKitRulesV1>();
  const treatments = new Map<string, Set<PartnerKitTreatmentV1>>();
  for (const slot of slots) {
    const identity = Object.hasOwn(marks, slot.identity) ? marks[slot.identity] : undefined;
    if (!identity) continue;
    if (!rulesById.has(slot.id)) rulesById.set(slot.id, rulesFor(identity, slot.form));
    const kind = slot.treatment === null ? null : slotTreatment(slot.treatment);
    const set = treatments.get(slot.id) ?? new Set<PartnerKitTreatmentV1>();
    // A slot that does not say is taken to be full colour, as a partner's logo is.
    set.add(kind ?? 'colour');
    treatments.set(slot.id, set);
  }
  const measured = [...rulesById].filter(([, rules]) => MARK_RULE_FIELDS.some(key => rules[key] !== undefined));
  if (!measured.length) return null;
  const vendor = record(doc) && record(doc.$extensions) && record(doc.$extensions[TOKEN_EXT]) ? doc.$extensions[TOKEN_EXT] as Rec : {};
  const label = measure.label || readDesignSystemIdentity(doc)?.label || printableText(vendor.name).slice(0, 120) || 'This design system';
  const report = checkMarkSet(boxes, {
    label,
    logoIds: measured.map(([id]) => id),
    rulesOf: (id) => rulesById.get(id) ?? {},
    stated: measured.map(([, rules]) => rules),
    own: true,
    treatmentsOf: (id) => [...(treatments.get(id) ?? ['colour'])],
  }, { ...measure, guestLogoIds: [...(measure.guestLogoIds ?? []), ...new Set(slots.map(slot => slot.id))] });
  return { ...report, label };
}
