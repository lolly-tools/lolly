// SPDX-License-Identifier: MPL-2.0
/**
 * Draft rules imported from a brand document (plan 386 M4).
 *
 * Normalises common draft-door aliases (`proposed`/`inferred` -> `draft`,
 * `recommended` -> `advisory`), refuses `approved` state through the draft door,
 * requires a source reference, locator and quoted sentence on every candidate
 * rule, and optionally checks each quote against extracted PDF page text.
 *
 * Pure: no filesystem, no network, no clock.
 */
import type { BrandRuleV1, BrandSystemV1 } from '@lolly-tools/core/brand-system-v1';
import { brandSkillScopeHints } from './brand-skill.ts';
import { brandSystemReading } from './brand-system.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { leaveOutScopedTokenText } from './token-scope.ts';

export const MAX_DRAFT_RULES = 512;
export const MAX_QUOTE_CHARS = 500;
export const MAX_ORIGIN_TEXT_CHARS = 500;

export interface DraftAliasChange {
  ruleId: string;
  index: number;
  field: 'review.state' | 'requirement';
  from: string;
  to: string;
}

export type DraftQuoteStatus = 'found' | 'wrong-page' | 'not-found' | 'not-checked';

export interface DraftQuoteCheck {
  ruleId: string;
  status: DraftQuoteStatus;
  statedPage: number | null;
  actualPages: number[];
  locator: string;
  quote: string;
}

export interface DraftRuleProblem {
  index: number;
  ruleId?: string;
  pointer: string;
  code: string;
  message: string;
}

export interface ExtractedPageText {
  /** One-based page number. */
  page: number;
  text: string;
}

export interface PrepareRuleDraftsOptions {
  /** Extracted page text from the source document; omit when no source file is supplied. */
  pages?: readonly ExtractedPageText[];
  /** Existing roles from the target brand system, so roleIds references validate cleanly. */
  existingRoles?: BrandSystemV1['roles'];
}

export interface PrepareRuleDraftsResult {
  ok: boolean;
  rules: BrandRuleV1[];
  aliasChanges: DraftAliasChange[];
  quoteChecks: DraftQuoteCheck[];
  problems: DraftRuleProblem[];
  warnings: string[];
}

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => !!value && typeof value === 'object' && !Array.isArray(value);

/** Normalise text for quote matching: Unicode NFKC and collapsed whitespace. */
export function normaliseQuoteText(text: string): string {
  return text.normalize('NFKC').replace(/\s+/gu, ' ').trim();
}

/** Parse a 1-based page number from a locator string such as "page 9", "p. 9", or "9". */
export function parseLocatorPage(locator: string): number | null {
  const trimmed = locator.trim();
  if (!trimmed) return null;
  const prefixed = /^(?:page|pages|pg\.?|p\.?)\s*(\d+)/i.exec(trimmed);
  if (prefixed) {
    const n = Number(prefixed[1]);
    return Number.isSafeInteger(n) && n >= 1 ? n : null;
  }
  const bare = /^(\d+)(?:\s*[-–]\s*\d+)?$/.exec(trimmed);
  if (bare) {
    const n = Number(bare[1]);
    return Number.isSafeInteger(n) && n >= 1 ? n : null;
  }
  const embedded = /\b(?:page|pages|pg\.?|p\.?)\s*(\d+)\b/i.exec(trimmed);
  if (embedded) {
    const n = Number(embedded[1]);
    return Number.isSafeInteger(n) && n >= 1 ? n : null;
  }
  return null;
}

/** Check one quoted sentence against extracted pages (or report not-checked when pages are omitted). */
export function checkRuleQuote(
  ruleId: string,
  quote: string,
  locator: string,
  pages?: readonly ExtractedPageText[],
): DraftQuoteCheck {
  const statedPage = parseLocatorPage(locator);
  if (!pages) {
    return { ruleId, status: 'not-checked', statedPage, actualPages: [], locator, quote };
  }
  const needle = normaliseQuoteText(quote);
  const actualPages: number[] = [];
  if (needle) {
    for (const entry of pages) {
      if (!Number.isSafeInteger(entry.page) || entry.page < 1) continue;
      const haystack = normaliseQuoteText(entry.text);
      if (haystack.includes(needle)) actualPages.push(entry.page);
    }
  }
  if (statedPage !== null && actualPages.includes(statedPage)) {
    return { ruleId, status: 'found', statedPage, actualPages, locator, quote };
  }
  if (actualPages.length > 0) {
    return { ruleId, status: 'wrong-page', statedPage, actualPages, locator, quote };
  }
  return { ruleId, status: 'not-found', statedPage, actualPages: [], locator, quote };
}

function cleanInertText(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d) out += ' ';
    else if (code >= 0x20 && code !== 0x7f) out += value[i]!;
  }
  return out.replace(/\s+/gu, ' ').trim();
}

/**
 * Validate and normalise candidate draft rules from a JSON document (array or `{ rules: [...] }`).
 */
export function prepareRuleDrafts(
  input: unknown,
  options: PrepareRuleDraftsOptions = {},
): PrepareRuleDraftsResult {
  const problems: DraftRuleProblem[] = [];
  const aliasChanges: DraftAliasChange[] = [];
  const quoteChecks: DraftQuoteCheck[] = [];
  const warnings: string[] = [];

  const rawList = Array.isArray(input)
    ? input
    : isRecord(input) && Array.isArray(input.rules)
      ? input.rules
      : null;

  if (!rawList) {
    return {
      ok: false,
      rules: [],
      aliasChanges: [],
      quoteChecks: [],
      problems: [{ index: -1, pointer: '', code: 'INVALID_DRAFT_INPUT', message: 'Expected a JSON array of candidate rules or an object with a rules array.' }],
      warnings: [],
    };
  }
  if (rawList.length > MAX_DRAFT_RULES) {
    return {
      ok: false,
      rules: [],
      aliasChanges: [],
      quoteChecks: [],
      problems: [{ index: -1, pointer: '', code: 'TOO_MANY_DRAFTS', message: `At most ${MAX_DRAFT_RULES} candidate rules can be drafted at once.` }],
      warnings: [],
    };
  }

  const normalised: BrandRuleV1[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < rawList.length; i++) {
    const raw = rawList[i];
    const basePointer = `/rules/${i}`;
    if (!isRecord(raw)) {
      problems.push({ index: i, pointer: basePointer, code: 'INVALID_RULE', message: `Candidate rule ${i} must be an object.` });
      continue;
    }

    const ruleId = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `rule-${i}`;
    if (typeof raw.id !== 'string' || !raw.id.trim()) {
      problems.push({ index: i, pointer: `${basePointer}/id`, code: 'MISSING_RULE_ID', message: `Candidate rule ${i} is missing a non-empty id.` });
      continue;
    }
    if (seenIds.has(ruleId)) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/id`, code: 'DUPLICATE_RULE_ID', message: `Duplicate rule id "${ruleId}" in candidate drafts.` });
      continue;
    }
    seenIds.add(ruleId);

    // 1. review.state normalisation and approval refusal.
    const rawReview = raw.review;
    if (rawReview !== undefined && !isRecord(rawReview)) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/review`, code: 'INVALID_REVIEW', message: `Rule "${ruleId}" has an invalid review object.` });
      continue;
    }
    const rawState = isRecord(rawReview) ? rawReview.state : undefined;
    if (rawState === 'approved') {
      problems.push({
        index: i,
        ruleId,
        pointer: `${basePointer}/review/state`,
        code: 'DRAFT_CANNOT_APPROVE',
        message: `Rule "${ruleId}" has review.state "approved". The draft door cannot approve a rule; approve rules in the Rules room.`,
      });
      continue;
    }
    if (rawState === 'proposed' || rawState === 'inferred') {
      aliasChanges.push({ ruleId, index: i, field: 'review.state', from: rawState, to: 'draft' });
    } else if (rawState !== undefined && rawState !== 'draft') {
      problems.push({
        index: i,
        ruleId,
        pointer: `${basePointer}/review/state`,
        code: 'INVALID_REVIEW_STATE',
        message: `Rule "${ruleId}" has review.state ${JSON.stringify(rawState)}. Expected "draft", "proposed", "inferred", or omitted.`,
      });
      continue;
    }

    // 2. requirement normalisation.
    let requirement: 'advisory' | 'required';
    if (raw.requirement === 'recommended') {
      aliasChanges.push({ ruleId, index: i, field: 'requirement', from: 'recommended', to: 'advisory' });
      requirement = 'advisory';
    } else if (raw.requirement === 'advisory' || raw.requirement === 'required') {
      requirement = raw.requirement;
    } else {
      problems.push({
        index: i,
        ruleId,
        pointer: `${basePointer}/requirement`,
        code: 'INVALID_REQUIREMENT',
        message: `Rule "${ruleId}" has requirement ${JSON.stringify(raw.requirement)}. Expected "required", "advisory", or "recommended".`,
      });
      continue;
    }

    // 3. origin: source reference and locator required.
    const rawOrigin = raw.origin;
    if (!isRecord(rawOrigin)) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/origin`, code: 'MISSING_ORIGIN', message: `Rule "${ruleId}" must include an origin with reference and locator.` });
      continue;
    }
    if (rawOrigin.kind !== undefined && rawOrigin.kind !== 'source') {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/origin/kind`, code: 'INVALID_ORIGIN_KIND', message: `Rule "${ruleId}" must have origin.kind "source" when drafted from a document.` });
      continue;
    }
    const reference = typeof rawOrigin.reference === 'string' ? cleanInertText(rawOrigin.reference) : '';
    const locator = typeof rawOrigin.locator === 'string' ? cleanInertText(rawOrigin.locator) : '';
    if (!reference || [...reference].length > MAX_ORIGIN_TEXT_CHARS) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/origin/reference`, code: 'MISSING_ORIGIN_REFERENCE', message: `Rule "${ruleId}" must include a source reference (1 to ${MAX_ORIGIN_TEXT_CHARS} characters).` });
      continue;
    }
    if (!locator || [...locator].length > MAX_ORIGIN_TEXT_CHARS) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/origin/locator`, code: 'MISSING_ORIGIN_LOCATOR', message: `Rule "${ruleId}" must include a page locator (1 to ${MAX_ORIGIN_TEXT_CHARS} characters).` });
      continue;
    }

    // 4. parameters + quote extraction and inert-text hygiene.
    const rawParams = isRecord(raw.parameters) ? { ...raw.parameters } : {};
    const topQuote = typeof raw.quote === 'string' ? raw.quote : undefined;
    const paramQuote = typeof rawParams.quote === 'string' ? rawParams.quote : undefined;
    const rawQuote = paramQuote ?? topQuote;
    if (typeof rawQuote !== 'string') {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/parameters/quote`, code: 'MISSING_QUOTE', message: `Rule "${ruleId}" must include a quoted sentence from the source document.` });
      continue;
    }
    const quote = cleanInertText(rawQuote);
    if (!quote) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/parameters/quote`, code: 'EMPTY_QUOTE', message: `Rule "${ruleId}" has an empty quote.` });
      continue;
    }
    if ([...quote].length > MAX_QUOTE_CHARS) {
      problems.push({ index: i, ruleId, pointer: `${basePointer}/parameters/quote`, code: 'QUOTE_TOO_LONG', message: `Rule "${ruleId}" quote exceeds ${MAX_QUOTE_CHARS} characters.` });
      continue;
    }
    if (brandSkillScopeHints(quote).length > 0) {
      problems.push({
        index: i,
        ruleId,
        pointer: `${basePointer}/parameters/quote`,
        code: 'QUOTE_SCOPE_HINT',
        message: `Rule "${ruleId}" quote speaks about permissions or running code and was refused as inert text.`,
      });
      continue;
    }
    rawParams.quote = quote;

    // Build closed-schema BrandRuleV1 candidate (without top-level `quote`).
    const candidate: Rec = {
      id: ruleId,
      label: typeof raw.label === 'string' ? raw.label : '',
      kind: typeof raw.kind === 'string' ? raw.kind : '',
      roleIds: Array.isArray(raw.roleIds) ? raw.roleIds : [],
      parameters: rawParams,
      ...(raw.scope !== undefined ? { scope: raw.scope } : {}),
      requirement,
      origin: { kind: 'source', reference, locator },
      review: { state: 'draft' },
      ...(raw.description !== undefined ? { description: raw.description } : {}),
    };

    // Strip any scoped token text on label/description inside a synthetic vendor container.
    const scoped = leaveOutScopedTokenText({ $extensions: { [TOKEN_EXT]: { brandSystem: { rules: [candidate] } } } });
    if (scoped.leftOut.length > 0) {
      warnings.push(`Rule "${ruleId}" contained scoped text in ${scoped.leftOut.map(item => item.field).join(', ')} that was removed.`);
    }
    const cleanedCandidate = ((((scoped.doc as Rec).$extensions as Rec)[TOKEN_EXT] as Rec).brandSystem as Rec).rules as Rec[];
    normalised.push(cleanedCandidate[0] as unknown as BrandRuleV1);
    quoteChecks.push(checkRuleQuote(ruleId, quote, locator, options.pages));
  }

  if (problems.length > 0) {
    return { ok: false, rules: [], aliasChanges, quoteChecks: [], problems, warnings };
  }

  // Validate all normalised rules through the canonical BrandSystemV1 validator.
  const envelope: BrandSystemV1 = {
    schemaVersion: 1,
    id: 'draft-validation',
    label: 'Draft validation',
    roles: options.existingRoles ? structuredClone(options.existingRoles) : [],
    bindings: [],
    rules: normalised,
  };
  const reading = brandSystemReading(envelope);
  if (reading.state !== 'readable') {
    const schemaProblems: DraftRuleProblem[] = reading.problems.map(problem => {
      const match = /^\/rules\/(\d+)/.exec(problem.pointer);
      const index = match ? Number(match[1]) : -1;
      const ruleId = index >= 0 && normalised[index] ? normalised[index]!.id : undefined;
      return {
        index,
        ...(ruleId ? { ruleId } : {}),
        pointer: problem.pointer,
        code: 'INVALID_RULE_SCHEMA',
        message: problem.message,
      };
    });
    return { ok: false, rules: [], aliasChanges, quoteChecks: [], problems: schemaProblems, warnings };
  }

  return {
    ok: true,
    rules: reading.system.rules,
    aliasChanges,
    quoteChecks,
    problems: [],
    warnings,
  };
}

/**
 * Upsert validated draft rules into a token document's `$extensions["com.suse.lolly"].brandSystem.rules`.
 * Returns a new cloned document without mutating the input.
 */
export function mergeDraftRulesIntoDoc(
  doc: Record<string, unknown>,
  drafts: readonly BrandRuleV1[],
  fallbackLabel = 'Design system',
): Record<string, unknown> {
  const next = structuredClone(doc);
  const extensions = isRecord(next.$extensions) ? { ...next.$extensions } : {};
  const lollyExt = isRecord(extensions[TOKEN_EXT]) ? { ...(extensions[TOKEN_EXT] as Rec) } : {};
  const existingSystem = isRecord(lollyExt.brandSystem) ? structuredClone(lollyExt.brandSystem) as unknown as BrandSystemV1 : null;

  const system: BrandSystemV1 = existingSystem && existingSystem.schemaVersion === 1 && Array.isArray(existingSystem.rules)
    ? existingSystem
    : {
        schemaVersion: 1,
        id: 'brand-system',
        label: fallbackLabel,
        roles: [],
        bindings: [],
        rules: [],
      };

  const rules = [...system.rules];
  for (const draft of drafts) {
    const clone = structuredClone(draft);
    clone.review = { state: 'draft' };
    const existingIndex = rules.findIndex(rule => rule.id === clone.id);
    if (existingIndex >= 0) rules[existingIndex] = clone;
    else rules.push(clone);
  }
  system.rules = rules;
  lollyExt.brandSystem = system;
  extensions[TOKEN_EXT] = lollyExt;
  next.$extensions = extensions;
  return next;
}
