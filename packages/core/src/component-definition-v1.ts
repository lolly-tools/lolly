// SPDX-License-Identifier: MPL-2.0
/**
 * Document Model Step 3 contracts (`ComponentDefinitionV1` and `DependencyGraphV1`)
 * generalising `DesignToolDraftV1` (Plan 190 & Plan 276 `02-records.md`).
 *
 * Pure, deterministic, timestamp-free data contracts and validators.
 */

import type { DesignChoiceV1, DesignInputV1, DesignResponsiveV1, DesignTextRecipeV1, DesignToolDraftV1 } from './design-tool-v1.ts';

export const COMPONENT_DEFINITION_VERSION = 1 as const;
export const DEPENDENCY_GRAPH_VERSION = 1 as const;

export const DEPENDENCY_NODE_KINDS = [
  'tool',
  'component',
  'asset',
  'font',
  'token-set',
  'design-version',
  'extension',
] as const;
export type DependencyNodeKindV1 = (typeof DEPENDENCY_NODE_KINDS)[number];

export const DEPENDENCY_ORIGINS = ['declared', 'observed', 'both'] as const;
export type DependencyOriginV1 = (typeof DEPENDENCY_ORIGINS)[number];

export const DEPENDENCY_EDGE_KINDS = ['uses', 'instantiates', 'inherits', 'binds', 'produces'] as const;
export type DependencyEdgeKindV1 = (typeof DEPENDENCY_EDGE_KINDS)[number];

export interface DependencyPinV1 {
  policy: 'exact' | 'compatible' | 'floating';
  target: string;
}

export interface DependencyNodeV1 {
  id: string;
  kind: DependencyNodeKindV1;
  version?: string;
  digest?: string;
  origin: DependencyOriginV1;
  pin?: DependencyPinV1;
}

export interface DependencyEdgeV1 {
  from: string;
  to: string;
  kind: DependencyEdgeKindV1;
}

export interface DependencyGraphV1 {
  version: typeof DEPENDENCY_GRAPH_VERSION;
  nodes: readonly DependencyNodeV1[];
  edges: readonly DependencyEdgeV1[];
}

export interface ComponentSlotV1 {
  id: string;
  label: string;
  acceptedKinds: ReadonlyArray<'text' | 'image' | 'chart' | 'component' | 'vector'>;
  required?: boolean;
}

export interface DeclaredDependencyV1 {
  id: string;
  kind: DependencyNodeKindV1;
  version?: string;
  digest?: string;
  required?: 'required' | 'optional' | 'degrades';
}

export interface ComponentDefinitionV1 {
  schemaVersion: typeof COMPONENT_DEFINITION_VERSION;
  id: string;
  name: string;
  version: string;
  kind: 'design-component' | 'tool-template';
  description?: string;
  inputs: readonly DesignInputV1[];
  choices: readonly DesignChoiceV1[];
  recipes: readonly DesignTextRecipeV1[];
  slots?: readonly ComponentSlotV1[];
  responsive?: DesignResponsiveV1;
  communication?: string;
  dependencies?: readonly DeclaredDependencyV1[];
}

const NODE_KIND_SET = new Set<string>(DEPENDENCY_NODE_KINDS);
const ORIGIN_SET = new Set<string>(DEPENDENCY_ORIGINS);
const EDGE_KIND_SET = new Set<string>(DEPENDENCY_EDGE_KINDS);
const ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/@-]{0,160}$/;

function compareNodes(a: DependencyNodeV1, b: DependencyNodeV1): number {
  return (
    a.kind.localeCompare(b.kind)
    || a.id.localeCompare(b.id)
    || (a.version ?? '').localeCompare(b.version ?? '')
  );
}

function compareEdges(a: DependencyEdgeV1, b: DependencyEdgeV1): number {
  return (
    a.from.localeCompare(b.from)
    || a.to.localeCompare(b.to)
    || a.kind.localeCompare(b.kind)
  );
}

/**
 * Builds a canonical, deterministic `DependencyGraphV1` sorted by `(kind, id, version)`
 * and deduplicating merged `declared` + `observed` nodes into `origin: 'both'`.
 */
export function buildDependencyGraphV1(
  rawNodes: readonly DependencyNodeV1[],
  rawEdges: readonly DependencyEdgeV1[],
): DependencyGraphV1 {
  const nodeMap = new Map<string, DependencyNodeV1>();
  for (const n of rawNodes) {
    if (!ID_RE.test(n.id) || !NODE_KIND_SET.has(n.kind) || !ORIGIN_SET.has(n.origin)) {
      throw new Error(`Invalid dependency node "${n.id}" (${n.kind}).`);
    }
    const key = `${n.kind}\u0000${n.id}\u0000${n.version ?? ''}`;
    const prev = nodeMap.get(key);
    if (!prev) {
      nodeMap.set(key, { ...n, ...(n.pin ? { pin: { ...n.pin } } : {}) });
    } else {
      const mergedOrigin: DependencyOriginV1 = prev.origin === n.origin ? prev.origin : 'both';
      nodeMap.set(key, {
        ...prev,
        ...n,
        origin: mergedOrigin,
      });
    }
  }

  const validIds = new Set([...nodeMap.values()].map((n) => n.id));
  const edgeMap = new Map<string, DependencyEdgeV1>();
  for (const e of rawEdges) {
    if (!EDGE_KIND_SET.has(e.kind)) throw new Error(`Invalid dependency edge kind "${e.kind}".`);
    if (!validIds.has(e.from) || !validIds.has(e.to)) {
      throw new Error(`Dependency edge "${e.from} -> ${e.to}" references an undeclared node.`);
    }
    const key = `${e.from}\u0000${e.to}\u0000${e.kind}`;
    edgeMap.set(key, { from: e.from, to: e.to, kind: e.kind });
  }

  return {
    version: DEPENDENCY_GRAPH_VERSION,
    nodes: [...nodeMap.values()].sort(compareNodes),
    edges: [...edgeMap.values()].sort(compareEdges),
  };
}

export function parseDependencyGraphV1(raw: unknown): DependencyGraphV1 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid DependencyGraphV1.');
  }
  const r = raw as Record<string, unknown>;
  if (r.version !== DEPENDENCY_GRAPH_VERSION || !Array.isArray(r.nodes) || !Array.isArray(r.edges)) {
    throw new Error('DependencyGraphV1 requires version 1, nodes[], and edges[].');
  }
  return buildDependencyGraphV1(r.nodes as DependencyNodeV1[], r.edges as DependencyEdgeV1[]);
}

/** Lifts an existing v0 `DesignToolDraftV1` into a `ComponentDefinitionV1` (`02-records.md`). */
export function componentFromDesignToolDraft(
  draft: DesignToolDraftV1,
  declaredDeps: readonly DeclaredDependencyV1[] = [],
): ComponentDefinitionV1 {
  // Enforce the one-writer-per-(layerId, property) invariant across inputs & recipes
  const writers = new Map<string, string>();
  const claim = (layerId: string, prop: string, owner: string) => {
    const key = `${layerId}\u0000${prop}`;
    const existing = writers.get(key);
    if (existing && existing !== owner) {
      throw new Error(`Conflicting writers "${existing}" and "${owner}" on target "${layerId}.${prop}".`);
    }
    writers.set(key, owner);
  };
  for (const inp of draft.inputs) {
    for (const t of inp.targets) claim(t.layerId, t.property, `input:${inp.input.id}`);
  }
  for (let i = 0; i < draft.recipes.length; i++) {
    const rec = draft.recipes[i]!;
    claim(rec.target.layerId, rec.target.property, `recipe:${i}`);
  }

  return {
    schemaVersion: COMPONENT_DEFINITION_VERSION,
    id: draft.id,
    name: draft.name,
    version: draft.version,
    kind: draft.sourceTool ? 'tool-template' : 'design-component',
    ...(draft.description ? { description: draft.description } : {}),
    inputs: structuredClone(draft.inputs),
    choices: structuredClone(draft.choices),
    recipes: structuredClone(draft.recipes),
    ...(draft.responsive ? { responsive: structuredClone(draft.responsive) } : {}),
    ...(draft.communication ? { communication: draft.communication } : {}),
    ...(declaredDeps.length > 0 ? { dependencies: structuredClone(declaredDeps) } : {}),
  };
}

export function parseComponentDefinitionV1(raw: unknown): ComponentDefinitionV1 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid ComponentDefinitionV1.');
  }
  const r = raw as Record<string, unknown>;
  if (r.schemaVersion !== COMPONENT_DEFINITION_VERSION) {
    throw new Error(`Expected ComponentDefinitionV1 schemaVersion ${COMPONENT_DEFINITION_VERSION}.`);
  }
  if (typeof r.id !== 'string' || !ID_RE.test(r.id)) throw new Error('Invalid ComponentDefinitionV1.id.');
  if (typeof r.name !== 'string' || !r.name.trim()) throw new Error('Invalid ComponentDefinitionV1.name.');
  if (typeof r.version !== 'string' || !r.version.trim()) throw new Error('Invalid ComponentDefinitionV1.version.');
  if (r.kind !== 'design-component' && r.kind !== 'tool-template') {
    throw new Error('Invalid ComponentDefinitionV1.kind.');
  }
  if (!Array.isArray(r.inputs) || !Array.isArray(r.choices) || !Array.isArray(r.recipes)) {
    throw new Error('ComponentDefinitionV1 requires inputs[], choices[], and recipes[].');
  }
  return structuredClone(raw) as ComponentDefinitionV1;
}
