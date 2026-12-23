// SPDX-License-Identifier: MPL-2.0
/** Whether this browser offers a model context. The tool descriptions live in site-tools.ts, loaded only when one does. */

export interface SiteToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean };
  execute(input: unknown): Promise<unknown>;
}
export interface SiteModelContext {
  registerTool(tool: SiteToolDefinition): void | Promise<void>;
  unregisterTool?(name: string): void | Promise<void>;
}
export interface SiteToolsDocument { defaultView: { readonly top: unknown } | null; modelContext?: SiteModelContext }
export interface SiteToolsNavigator { modelContext?: SiteModelContext }

export function resolveModelContext(doc?: SiteToolsDocument, nav?: SiteToolsNavigator): SiteModelContext | null {
  const winNav = (doc?.defaultView as { navigator?: SiteToolsNavigator } | null | undefined)?.navigator;
  const globalNav = typeof navigator !== 'undefined' ? (navigator as SiteToolsNavigator) : undefined;
  for (const candidate of [nav?.modelContext, winNav?.modelContext, globalNav?.modelContext, doc?.modelContext]) {
    if (typeof candidate?.registerTool === 'function') return candidate;
  }
  return null;
}

export function siteModelContext(doc: SiteToolsDocument, nav?: SiteToolsNavigator): SiteModelContext | null {
  if (!doc.defaultView || doc.defaultView.top !== doc.defaultView) return null;
  return resolveModelContext(doc, nav);
}

export function hasSiteModelContext(doc: SiteToolsDocument, nav?: SiteToolsNavigator): boolean {
  return siteModelContext(doc, nav) !== null;
}
