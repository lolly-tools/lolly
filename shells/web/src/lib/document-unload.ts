// SPDX-License-Identifier: MPL-2.0
const checks = new Set<() => boolean>();

export function hasUnsavedEditors(): boolean {
  return Array.from(checks).some((check) => check());
}

// The in-app Save & leave dialog cannot intercept a reload or a tab close.
// Keep clean documents eligible for the browser's back/forward cache.
export function protectDocumentUnload(
  target: Window,
  view: HTMLElement,
  unsaved: () => boolean
): () => void {
  checks.add(unsaved);
  let armed = false;
  function warn(event: BeforeUnloadEvent) {
    if (!unsaved()) return;
    event.preventDefault();
    event.returnValue = true;
  }
  function sync() {
    const needed = unsaved();
    if (armed === needed) return;
    armed = needed;
    if (armed) target.addEventListener('beforeunload', warn);
    else target.removeEventListener('beforeunload', warn);
  }
  view.addEventListener('lolly-session-status', sync, true);
  view.addEventListener('lolly:export-complete', sync);
  sync();
  return () => {
    checks.delete(unsaved);
    target.removeEventListener('beforeunload', warn);
    view.removeEventListener('lolly-session-status', sync, true);
    view.removeEventListener('lolly:export-complete', sync);
  };
}
