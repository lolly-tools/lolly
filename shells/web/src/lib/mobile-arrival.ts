// SPDX-License-Identifier: MPL-2.0
import { arrivalIntent } from './arrival-intent.ts';
import { deepLinkToHash } from './deep-link.ts';
import { tauriInvoke } from './nearby-boot.ts';

interface MobileEvent { kind?: unknown; value?: unknown }
const deferred: MobileEvent[] = [];

/** Both native queues are destructive reads. Leave files and unrelated launches
 * for the ordinary intake, which needs the mounted shell and its picker host. */
export async function mobileArrival(win: Window, invoke = tauriInvoke()): Promise<string | null> {
  const bridge = (win as Window & { LollyShare?: { pendingDeepLink?(): string | null } }).LollyShare;
  const android = bridge?.pendingDeepLink;
  const raw = android ? [{ kind: 'deepLink', value: android.call(bridge) }] : await invoke?.('mobile_poll_events');
  if (!Array.isArray(raw)) return null;
  let destination: string | null = null;
  for (const event of raw as MobileEvent[]) {
    if (!destination && event?.kind === 'deepLink' && typeof event.value === 'string') {
      let hash = deepLinkToHash(event.value);
      if (!hash && /^https?:\/\//i.test(event.value)) {
        try {
          const url = new URL(event.value);
          hash = !url.hash || url.hash === '#/' ? '#' + url.pathname + url.search : url.hash;
        } catch { continue; }
      }
      if (hash && arrivalIntent(hash)) { destination = hash; continue; }
    }
    if (event?.value != null) deferred.push(event);
  }
  return destination;
}

export function takeMobileEvents(): MobileEvent[] {
  return deferred.splice(0);
}
