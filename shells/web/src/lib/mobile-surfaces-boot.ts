// SPDX-License-Identifier: MPL-2.0
/**
 * Lazy post-paint boot sync for mobile home-screen widgets, Quick Settings
 * tiles, Control Center controls and Direct Share shortcuts.
 *
 * Loaded dynamically from `main.ts` only when `isTauriMobileShell()` is true so
 * the browser build pays zero bytes.
 */

import type { Profile } from '@lolly-tools/core/host-v1';
import { loadFavourites } from './favourites.ts';
import {
  buildQuickCreateItems,
  MOBILE_SCHEDULE_CACHE_KEY,
  syncMobileQuickCreate,
  syncMobileSchedule,
  type ScheduleSurfaceItemV1,
} from './mobile-surfaces.ts';
import { isTauriMobileShell } from './native-shell.ts';
import { tauriInvoke, type TauriInvoke } from './nearby-boot.ts';

export interface MobileSurfacesBootHost {
  profile?: {
    get(): Promise<Profile>;
  };
}

export interface MobileSurfacesBootEnv {
  invoke?: TauriInvoke;
  isMobile?: () => boolean;
  readCachedSchedule?: () => ScheduleSurfaceItemV1[] | null;
  toolNames?: () => ReadonlyMap<string, string>;
  events?: EventTarget;
}

interface ToolIndexCarrier {
  __toolIndex?: { tools?: Array<{ id?: string; name?: string }> };
  __toolIndexSlim?: { tools?: Array<{ id?: string; name?: string }> };
}

function collectCatalogToolNames(): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  const carrier: typeof globalThis & ToolIndexCarrier = globalThis;
  const lists = [carrier.__toolIndexSlim?.tools, carrier.__toolIndex?.tools];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (typeof entry?.id === 'string' && typeof entry?.name === 'string' && entry.name.trim()) {
        map.set(entry.id, entry.name.trim());
      }
    }
  }
  return map;
}

function defaultReadCachedSchedule(): ScheduleSurfaceItemV1[] | null {
  try {
    const raw = globalThis.localStorage?.getItem(MOBILE_SCHEDULE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is ScheduleSurfaceItemV1 =>
        Boolean(
          item
            && typeof item === 'object'
            && typeof (item as ScheduleSurfaceItemV1).id === 'string'
            && typeof (item as ScheduleSurfaceItemV1).title === 'string'
            && typeof (item as ScheduleSurfaceItemV1).channel === 'string'
            && typeof (item as ScheduleSurfaceItemV1).publishAt === 'string'
            && typeof (item as ScheduleSurfaceItemV1).deepLink === 'string',
        ),
    );
  } catch {
    return null;
  }
}

let activeTeardown: (() => void) | null = null;

/** Reset module singleton state between headless unit tests. */
export function _resetMobileSurfacesBootForTests(): void {
  activeTeardown?.();
  activeTeardown = null;
}

/**
 * Sync Quick Create favourites and any cached schedule to the native surfaces
 * store on boot, and keep Quick Create updated as stars change.
 */
export function installMobileSurfacesBoot(
  host: MobileSurfacesBootHost,
  env: MobileSurfacesBootEnv = {},
): () => void {
  const isMobile = env.isMobile ?? isTauriMobileShell;
  if (!isMobile()) return () => {};
  const invoke = env.invoke ?? tauriInvoke();
  if (!invoke) return () => {};

  activeTeardown?.();

  const readToolNames = env.toolNames ?? collectCatalogToolNames;
  const readCachedSchedule = env.readCachedSchedule ?? defaultReadCachedSchedule;

  const syncFavouritesNow = async (): Promise<void> => {
    try {
      if (!host.profile) return;
      const profile = await host.profile.get();
      const favs = loadFavourites(profile);
      const items = buildQuickCreateItems(favs, readToolNames());
      await syncMobileQuickCreate(items, invoke);
    } catch {
      /* non-fatal background widget sync */
    }
  };

  const syncScheduleFromCache = async (): Promise<void> => {
    try {
      const cached = readCachedSchedule();
      if (!cached) return;
      await syncMobileSchedule(cached, invoke);
    } catch {
      /* non-fatal background schedule sync */
    }
  };

  const onFavouritesChanged = (): void => {
    void syncFavouritesNow();
  };

  const onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void syncFavouritesNow();
    }
  };

  const eventBus: EventTarget | null =
    env.events ?? (typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null);

  eventBus?.addEventListener('lolly:favourites-changed', onFavouritesChanged);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  void syncFavouritesNow();
  void syncScheduleFromCache();

  const teardown = (): void => {
    eventBus?.removeEventListener('lolly:favourites-changed', onFavouritesChanged);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
  activeTeardown = teardown;
  return teardown;
}
