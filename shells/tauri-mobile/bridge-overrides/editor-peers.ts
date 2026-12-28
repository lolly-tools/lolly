// SPDX-License-Identifier: MPL-2.0
/** A targeted event stays inside this running iOS app, including offline. */
import { emitTo } from '@tauri-apps/api/event';
import { getAllWebviewWindows, getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { currentAccountScope, currentAccountScopeKey } from '../../web/src/lib/account-scope.ts';
import { editorWindows, installEditorWindows } from '../../web/src/lib/editor-windows.ts';
import { getInstanceBase } from '../../web/src/lib/instance.ts';
import { isTauriMobileShell } from '../../web/src/lib/native-shell.ts';
import { createEditorWindows, type WindowMessage } from './editor-sync.ts';

const event = 'lolly:editor-windows';
const editorLabel = (label: string) => label === 'main' || /^ios-editor-[0-9a-f]+$/.test(label);

export function installEditorPeers(): void {
  if (editorWindows || !isTauriMobileShell() || /Android/.test(navigator.userAgent) || window !== window.top) return;
  const current = getCurrentWebviewWindow();
  if (!editorLabel(current.label)) return;
  let ready: Promise<unknown>;
  const scope = () => currentAccountScope().kind === 'guest' ? null
    : JSON.stringify([getInstanceBase(), currentAccountScopeKey()]);
  async function deliver(message: WindowMessage, to?: string) {
    await ready;
    const targets = to ? [to] : (await getAllWebviewWindows()).map(view => view.label);
    if (message.scope !== scope()) return;
    await Promise.all(targets.filter(label => editorLabel(label) && label !== current.label)
      .map(label => emitTo({ kind: 'WebviewWindow', label }, event, message)));
  }
  installEditorWindows(createEditorWindows({
    label: current.label, scope,
    listen(receive) {
      ready = current.listen<WindowMessage>(event, ({ payload }) => {
        if (payload && editorLabel(payload.from)) receive(payload);
      }).catch(error => console.warn('[lolly] Local window listener unavailable', error));
    },
    send(message, to) {
      // A scene can close between discovery and delivery.
      void deliver(message, to).catch(error => console.debug('[lolly] Local window unavailable', error));
    },
    onResume(handler) { window.addEventListener('lolly:app-resumed', handler); },
  }));
}
