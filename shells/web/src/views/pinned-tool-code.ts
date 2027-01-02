// SPDX-License-Identifier: MPL-2.0
import type { HookInitMsg, HookWorkerOut } from '../bridge/hook-worker.worker.ts';

/** A gallery pin may be the first and only visit before going offline. Wait
 *  for the same lazy modules as opening the tool, without mounting a canvas. */
export async function warmPinnedTool(layout?: string, isolated = false): Promise<void> {
  await Promise.all([
    import('../catalog/tool-references.ts'),
    import('../lib/mount-runtime.ts'),
    import('./tool.ts').then(m => m.warmMountModules()),
    import('../bridge/emoji.ts'),
    import('../brand-faces.ts'),
    import('../../../../engine/src/emoji-bundle.ts'),
    import('../../../../engine/src/color-tools.ts'),
    import('../../../../engine/src/geom-api.ts'),
    import('../../../../engine/src/connectors.ts'),
    import('../../../../engine/src/token-context.ts'),
    import('../../../../engine/src/canvas-fonts.ts'),
    import('../lib/colourway-seed.ts'),
    import('../lib/partner-kit-state.ts'),
    import('../lib/model-cache.ts'),
    import('../../../../engine/src/brand-voice.ts'),
    import('../lib/engagement.ts'),
    import('../lib/instance.ts'),
    import('../lib/send-targets-builtin.ts').then(m => m.ensureBuiltinSendTargets()),
    import('../bridge/identity.ts'),
    // The first edit writes a recovery draft and later a checkpoint. Wait
    // for both writers and their feedback before promising an offline pin.
    import('../bridge/revision-recovery-write.ts'),
    import('../bridge/revision-commit.ts'),
    import('../lib/undo-toast.ts'),
    // Reopening a saved document can reveal the delayed progress dialog.
    import('../styles/parts/job-toast.css'),
    import('../bridge/asset-checksum.ts'),
    import('../bridge/page-fallback-fonts.ts'),
    import('../bridge/geometry-host.ts').then(m => m.loadDefaultWebGeometryHost()),
    import('./tool/comm-line.ts'),
    import('./tool/member-line.ts'),
    import('./tool/emoji-section.ts'),
    import('../components/emoji-style-control.ts'),
    import('../components/theme-choices.ts'),
    import('./tool/contextual-actions-mount.ts'),
    import('./tool-agent-guidance.ts'),
    import('./agent-share.ts'),
    import('./tool-agent-editor.ts'),
    import('../lib/agent-invitation-host.ts'),
    import('../lib/design-system/brand-skills.ts'),
    import('./tool-input-comments.ts'),
    import('../../../../engine/src/colour-roles.ts'),
    import('../../../../engine/src/emoji-style.ts'),
    import('../bridge/offline-code.ts').then(m => m.warmOfflineCode()),
    isolated ? cacheHookWorker() : undefined,
    layout === 'editor' ? import('./free-canvas.ts')
      : layout === 'document' ? import('./doc-editor.ts')
      : layout === 'deck' ? import('./deck-editor.ts') : undefined,
  ]);
  // Include modules that started loading before the worker took control
  // and finished while the pin was waiting for the editor.
  await pinBootCode();
}

// The first gallery can import more modules before the service worker takes
// control than the worker's bounded idle pass keeps. An explicit pin waits
// for the rest of that page's code too, once per page even during a bulk pin.
let bootReady: Promise<void> | undefined;
function pinBootCode(): Promise<void> {
  bootReady ??= cacheBootCode().catch(error => { bootReady = undefined; throw error; });
  return bootReady;
}

async function cacheBootCode(): Promise<void> {
  const { bootSetUrls } = await import('../lib/sw-boot-set.ts');
  const paths = bootSetUrls(document, performance.getEntriesByType('resource'), location.origin)
    .filter(path => path.startsWith('/_app/') && /\.(?:m?js|css)$/.test(path));
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < paths.length) {
      const path = paths[next++]!;
      if (await caches.match(path, { ignoreVary: true })) continue;
      const response = await fetch(path, { cache: 'force-cache', redirect: 'error' });
      if (!response.ok) throw new Error('Could not save the editor');
      await response.arrayBuffer();
    }
  }));
}

// The worker build has its own geometry imports. Fetching the entry script
// alone misses those chunks. Initialise once with no tool source or host APIs.
let workerReady: Promise<void> | undefined;
function cacheHookWorker(): Promise<void> {
  workerReady ??= warmWorker().catch(error => { workerReady = undefined; throw error; });
  return workerReady;
}

async function warmWorker(): Promise<void> {
  const { default: url } = await import('../bridge/hook-worker.worker.ts?worker&url');
  const worker = new Worker(url, { type: 'module', name: 'wasm-portable:default' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(new Error('Could not save the tool worker'));
      timer = setTimeout(fail, 15_000);
      worker.onerror = fail;
      worker.onmessage = ({ data }: MessageEvent<HookWorkerOut>) => {
        if (data.t === 'init-done') data.compileError ? fail() : resolve();
      };
      worker.postMessage({
        t: 'init', runId: 1, hooksSource: '', tokenDoc: null, tokenExcluded: [],
        hostShape: {}, seeds: {}, shell: 'web', capabilities: [],
      } satisfies HookInitMsg);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
