// SPDX-License-Identifier: MPL-2.0
/**
 * The catalog's own design system became another one while the app was open.
 *
 * An app that has just connected to an instance starts with the bundled catalog on the
 * device, so everything read before the first sync finishes (the tokens, the chrome's
 * colours, whether the system is locked) is the bundled system's. The sync then stores the
 * instance's. Without this the old answers stood until the next start: SUSE was listed as
 * the design system, still editable and only partly on screen.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { switchDesignSystem, type SwitchHost } from './switch.ts';

let running: Promise<void> | null = null;

/** Read the design system again after a sync replaced the catalog's. `route` is the view on screen. */
export function followCatalogDesignSystem(shell: HostV1, route: () => string): Promise<void> {
  running ??= (async () => {
    const host = shell as SwitchHost;
    const registry = host.designSystems;
    registry.bust();
    host.tokens?.bust({ lock: true });
    const active = await registry.active();
    // Another system is in use: only the list and the lock were stale.
    if (active.source.kind !== 'shipped') return;
    const tab = await registry.deviceActiveId() !== active.id;
    const result = await switchDesignSystem(host, active.id, { tab, route: route() });
    host.log?.('info', 'Design system read again after the catalog changed', { name: result.record.label, locked: result.record.locked });
  })().finally(() => { running = null; });
  return running;
}
