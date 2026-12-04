// SPDX-License-Identifier: MPL-2.0
/** Portable brand vocabulary. Storage is additive; these records do not enforce rules. */
export interface BrandRoleV1 {
  id: string;
  label: string;
  description?: string;
  group?: string;
  resources: Array<{ type: 'token'; path: string } | { type: 'asset'; id: string }>;
}
export interface BrandRuleV1 {
  id: string;
  label: string;
  /** Registered producer/checker kind. Unknown kinds must remain unsupported. */
  kind: string;
  roleIds: string[];
  parameters: Record<string, unknown>;
  scope?: { tools?: string[]; modes?: string[]; outputs?: string[] };
  requirement: 'advisory' | 'required';
  origin: { kind: 'manual'; author: string } | { kind: 'source'; reference: string; locator?: string };
  review: { state: 'draft' } | { state: 'approved'; authority: string };
  description?: string;
}
export interface BrandSystemV1 {
  schemaVersion: 1;
  id: string;
  label: string;
  roles: BrandRoleV1[];
  /** Consumer slots are separate from the brand's role names and identities. */
  bindings: Array<{ id: string; roleId: string; consumer: { tool?: string; slot: string }; modes?: string[] }>;
  rules: BrandRuleV1[];
  /** Presentation order is optional and independent of the studio's rooms. */
  guide?: { groups: Array<{ id: string; label: string; roleIds: string[]; ruleIds: string[]; description?: string }> };
  extensions?: Record<string, unknown>;
}

/** Server-reviewed input mappings, independent of a brand's own terminology. */
export interface BrandPolicyMappingV1 {
  toolId: string;
  example: 'brand-poster' | 'brand-slide-title' | 'brand-slide-content' | 'brand-chart';
  mode: string;
  fields: Partial<Record<'accent' | 'type' | 'device' | 'heading' | 'body', string>>;
}

/**
 * The engine's colour slots. A brand's colour role can fill one; these names stay an
 * implementation detail the interface shows only as the answer to "how does Lolly read this?".
 */
export type ColourSlotV1 = 'primary' | 'on-primary' | 'secondary' | 'surface' | 'text' | 'muted' | 'edge';

/** One colour in a design system's own words: a `roles[]` entry with `group: "colourway"`, or a token nothing declares. */
export interface ColourRoleV1 {
  /** Permanent. Lowercase letters and hyphens, so `--brand-<id>` is a usable variable. */
  id: string;
  /** Free, bounded, inert text. For a role nothing declares, the id made readable. */
  label: string;
  description?: string;
  /** False for a hand-written token the record does not list. It keeps working by name. */
  declared: boolean;
  /** Its token path, `color.semantic.<id>`. */
  path: string;
  /** The slots it fills. Empty means it is read by name only. */
  slots: ColourSlotV1[];
}

/** What fills one slot, and how the file says so. */
export interface ColourSlotReadingV1 {
  slot: ColourSlotV1;
  /** The role that fills the slot; null when the system defines the slot itself. */
  roleId: string | null;
  /** `binding`: the record binds the slot. `self`: the role is the slot. `alias`: only the file's aliases point at the role. `system`: no role fills this slot. */
  source: 'binding' | 'self' | 'alias' | 'system';
  /** False when the record binds the slot and the colours do not link to that role yet. */
  written: boolean;
}

export interface ColourRoleIssueV1 {
  /** Stable, for an interface to explain. */
  code: string;
  message: string;
  subject?: string;
}

/** What a document says about its colour roles. See `readColourRoles` in the engine. */
export interface ColourRolesReadingV1 {
  /** `default`: none at all. `declared`: the record lists some. `undeclared`: the tokens hold some and nothing lists them. */
  state: 'default' | 'declared' | 'undeclared';
  record: 'absent' | 'readable' | 'unreadable';
  /** Declared roles in brand order, then undeclared ones as the document has them. */
  roles: ColourRoleV1[];
  /** The six slots a role can fill. */
  slots: ColourSlotReadingV1[];
  issues: ColourRoleIssueV1[];
}

/** One communication kind in the design system's own words. Metadata only. */
export interface CommunicationV1 {
  id: string;
  label: string;
  description?: string;
  issuer?: { name: string };
  made?: boolean;
  reason?: string;
}

/** Lifecycle state of a brand member (plan 391). */
export type BrandMemberStateV1 = 'current' | 'planned' | 'retired';

/** Suggested kinds for a brand member; any free-text kind is allowed. */
export const BRAND_MEMBER_SUGGESTED_KINDS = [
  'programme', 'product', 'range', 'project', 'distribution', 'event', 'campaign',
] as const;

/** One member of a brand (programme, product, range, project, distribution, event or campaign). */
export interface BrandMemberV1 {
  id: string;
  label: string;
  kind?: string;
  state: BrandMemberStateV1;
  line?: string;
  selection?: Record<string, string>;
  marks?: Record<string, string>;
  fields?: Record<string, string | number | boolean>;
  communications?: string[];
  parent?: string | null;
  replacedBy?: string | null;
  owner?: { name: string } | null;
  since?: string | null;
  until?: string | null;
  [key: string]: unknown;
}

/** Role of a related brand (plan 391 M7). */
export type BrandRelationRoleV1 = 'parent' | 'endorser' | 'funder' | 'partner';

/** Placement of a related brand's mark relative to its line (plan 391 M7). */
export type BrandRelationPlaceV1 = 'after-line' | 'beside' | 'foot';

/** One mark of a related brand and the grounds it is permitted on. */
export interface BrandRelationMarkV1 {
  asset: string;
  grounds: string[];
}

/** Stated usage terms for a related brand's mark. */
export interface BrandRelationTermsV1 {
  minHeight?: { px?: number; mm?: number; pt?: number };
  clearSpace?: number;
  [key: string]: unknown;
}

/** One related brand: a parent, endorser, funder or partner (plan 391 M7). */
export interface BrandRelationV1 {
  id: string;
  label: string;
  role: BrandRelationRoleV1;
  marks?: BrandRelationMarkV1[];
  line?: string;
  place?: BrandRelationPlaceV1;
  communications?: string[];
  kit?: string | null;
  terms?: BrandRelationTermsV1 | null;
  [key: string]: unknown;
}
