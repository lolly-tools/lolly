// SPDX-License-Identifier: MPL-2.0
/**
 * What an installed or remote tool may put on the page.
 *
 * Its hooks already run in a strict Worker (mount-runtime.ts). Its template is painted
 * into the app's own document, so a script or an event handler there would reach saved
 * work and, in the desktop app, native commands. This pass takes both out of everything
 * such a tool draws. It wraps the runtime, so each view that paints a tool gets the cleaned form.
 *
 * Kept: HTML, SVG, filters, styles, pictures, data attributes and the comment markers
 * that tie the drawing to its controls. Removed: scripts, event handlers, frames,
 * embedded objects, foreignObject and any address that runs code.
 */
import type { Runtime } from '../../../../engine/src/runtime.ts';

type Clean = (html: string) => string;
let cleaner: Promise<Clean> | null = null;

/** The pass itself. DOMPurify is large, so it loads with the first installed tool. */
export function untrustedTemplateCleaner(): Promise<Clean> {
  cleaner ??= import('dompurify').then(({ default: createPurify }) => {
    // An instance of its own: a hook added to the shared one would follow every caller.
    const purify = createPurify(window);
    purify.addHook('uponSanitizeAttribute', (node, data) => {
      // <use> may repeat a shape in the same drawing and nothing else.
      if (node.nodeName.toLowerCase() === 'use' && /^(?:xlink:)?href$/i.test(data.attrName) && !data.attrValue.trim().startsWith('#')) data.keepAttr = false;
    });
    return (html) => purify.sanitize(html, {
      USE_PROFILES: { html: true, svg: true, svgFilters: true },
      ADD_TAGS: ['use', '#comment'],
      ADD_ATTR: ['calcMode', 'contenteditable'],
      // Keeps a <style> that comes before the first element.
      FORCE_BODY: true,
    });
  });
  return cleaner;
}

/** Give every reader of `runtime`'s markup the cleaned form. */
export function withCleanMarkup<R extends Pick<Runtime, 'getHydrated' | 'subscribe' | 'applyFrameForExport'>>(runtime: R, clean: Clean): R {
  let from: string | null = null;
  let to = '';
  // One drawing is read several times between edits, so the last result is kept.
  const cleaned = (html: string): string => {
    if (html !== from) { to = clean(html); from = html; }
    return to;
  };
  const getHydrated = runtime.getHydrated.bind(runtime);
  const subscribe = runtime.subscribe.bind(runtime);
  const applyFrame = runtime.applyFrameForExport.bind(runtime);
  runtime.getHydrated = () => cleaned(getHydrated());
  runtime.subscribe = (fn) => subscribe((state) => fn({
    model: state.model,
    notices: state.notices,
    get hydrated() { return cleaned(state.hydrated); },
  }));
  runtime.applyFrameForExport = async (frame) => {
    const html = await applyFrame(frame);
    return html === null ? null : cleaned(html);
  };
  return runtime;
}
