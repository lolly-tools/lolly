// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { inputTableValue } from './block-table.ts';
import { wireTableFileIo } from './table-file-io.ts';

/** Load the full editor only when its summary button is used. */
export function wireTableWorkbench(
  wrap: HTMLElement,
  tid: string,
  runtime: Runtime,
  onDirty?: (id: string) => void,
  host?: Pick<HostV1, 'export'>,
): boolean {
  if (wrap.querySelector('[data-table-workbench]')) {
    const readInput = () => runtime.getModel().find((i) => i.id === tid)!;
    if (host) {
      wireTableFileIo(wrap, {
        host,
        input: readInput,
        read: () => inputTableValue(readInput()),
        commit: (next) => {
          void runtime.setInput(tid, next);
          onDirty?.(tid);
        },
      });
    }
    wrap.querySelector('[data-table-workbench]')!.addEventListener('click', () => {
      void import('./table-workbench.ts').then(({ openTableWorkbench }) =>
        openTableWorkbench({
          input: readInput,
          ...(host ? { host } : {}),
          commit: async (value) => {
            await runtime.setInput(tid, value);
            onDirty?.(tid);
          },
          preview: async (id, value) => {
            await runtime.setInput(id, value);
            onDirty?.(id);
          },
          diagnostics: () => {
            const key = readInput()?.tableEditor?.diagnostics;
            return key && /^\w+$/.test(key)
              ? runtime.getHydratedText(`{{#each ${key}}}{{row}}: {{message}}; {{/each}}`)
              : '';
          },
        }),
      );
    });
    return true;
  }
  return false;
}
