// SPDX-License-Identifier: MPL-2.0
// Invalidate synchronously, before any asynchronous sign-out or storage cleanup.
let generation = 0;
let workspace = '';
let principal = '';
let policy = '';
const listeners = new Set<() => void>();

export function previewSessionMatches(base: string, subject: string): boolean {
  return workspace === base && principal === subject;
}
export function previewGeneration(): number { return generation; }
export function previewScope(): string | undefined {
  return workspace || principal ? JSON.stringify([workspace, principal, policy]) : undefined;
}
export function onPreviewReset(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function resetPreviews(): void {
  generation++;
  for (const fn of listeners) {
    try { fn(); } catch (error) { console.error(error); }
  }
}
export function setPreviewWorkspace(base: string): void {
  if (workspace === base) return;
  workspace = base;
  principal = policy = '';
  resetPreviews();
}
export function setPreviewPrincipal(id: string, force = false): void {
  if (!force && principal === id) return;
  principal = id;
  policy = '';
  resetPreviews();
}
export function setPreviewPolicy(value: string): void {
  if (policy === value) return;
  policy = value;
  resetPreviews();
}
