// SPDX-License-Identifier: MPL-2.0
/** Classify the destination, never the person's rights. Work resolves those on each read. */
export function arrivalIntent(hash: string) {
  const [path = '', query] = hash.split('?');
  if (/^#\/join(?:-reply)?$/.test(path)) return 'room';
  if (/^#\/task(?:\/|$)/.test(path)) return 'request';
  if (/^#\/team\/project(?:\/|$)/.test(path) ||
    (/^#\/(?:projects|p)$/.test(path) && new URLSearchParams(query).has('team'))) return 'project';
  if (/^#\/team(?:\/|$)/.test(path)) return new URLSearchParams(query).has('thread') ? 'review' : 'piece';
  return null;
}

let visiting = false;
export const taskVisit = () => visiting;

const handle = /^[a-f0-9-]{36}$/;
const key = (ref: string) => 'lolly:arrival:' + ref;
const lifetime = 30 * 60_000;
let pending: { ref: string; value: string } | undefined;

/** Keep the ceremony payload out of route signatures, auth redirects and view history.
 * A tab without storage can still complete an uninterrupted ceremony. */
export function prepareArrival(win: Window): void {
  const { pathname, search, hash } = win.location;
  const route = !hash || hash === '#/' ? '#' + pathname + search : hash;
  if (!arrivalIntent(route)) return;
  visiting = true;
  const [path = '', raw] = route.split('?');
  const query = new URLSearchParams(raw);
  if (path === '#/join' || path === '#/join-reply') {
    const field = path === '#/join' ? 'inv' : 'ans';
    if (query.has(field)) {
      const ref = crypto.randomUUID();
      const value = JSON.stringify({ path, token: query.get(field), until: Date.now() + lifetime });
      pending = { ref, value };
      try { win.sessionStorage.setItem(key(ref), value); } catch { /* in memory only */ }
      query.set('ref', ref);
    }
  }
  if (route.startsWith('#/p?') || route.startsWith('#/projects?')) return;
  const safe = arrivalReturn('/' + path + '?' + query);
  if (safe !== pathname + search + hash) win.history.replaceState(win.history.state, '', safe);
}

/** Only the ceremony consumer sees the credential. A missing handle is a damaged
 * invitation, never an invitation to start a different task. */
export function ceremonyParams(win: Window, path: string, params: string): string {
  const ref = new URLSearchParams(params).get('ref');
  if (ref === null) return '';
  const field = path === '#/join' ? 'inv' : 'ans';
  if (handle.test(ref)) {
    try {
      const stored = pending?.ref === ref ? pending.value : win.sessionStorage.getItem(key(ref));
      const item = JSON.parse(stored || 'null');
      if (item?.path === path && item.until > Date.now() && typeof item.token === 'string') {
        pending = { ref, value: stored ?? '' };
        try { win.sessionStorage.removeItem(key(ref)); } catch { /* tab storage blocked */ }
        return new URLSearchParams({ [field]: item.token }).toString();
      }
      win.sessionStorage.removeItem(key(ref));
    } catch { /* unavailable after return */ }
  }
  return field + '=';
}

export function arrivalReturn(address: string): string {
  if (!address.startsWith('/') || address.startsWith('//') || /[\r\n\\]/.test(address)) return '/';
  const hash = address.includes('#') ? address.slice(address.indexOf('#')) : '#' + address;
  if (/^\/l\//.test(address) || /[?&]deep-link=/.test(address.split('#')[0] ?? '')) return '/';
  if (!arrivalIntent(hash)) return address;
  const [encoded = '', raw] = hash.split('?');
  let path = encoded;
  if (encoded.startsWith('#/team/') || encoded.startsWith('#/task/')) {
    try { path = decodeURIComponent(encoded); } catch { return encoded.startsWith('#/task/') ? '/#/task/' : '/#/team/'; }
  }
  if (/^#\/(team|task)\//.test(path) && !/^#\/(?:team\/(?:project\/)?|task\/)[\w.~-]{1,200}$/.test(path)) {
    return path.startsWith('#/task/') ? '/#/task/' : '/#/team/';
  }
  const params = new URLSearchParams(raw);
  const clean = new URLSearchParams();
  const keys = path.startsWith('#/join') ? ['ref'] : path.startsWith('#/team/project/') ? ['file']
    : path.startsWith('#/team/') ? ['thread'] : path.startsWith('#/task/') ? [] : ['team', 'tab', 'folder', 'file'];
  for (const name of keys) {
    const value = params.get(name);
    if (value !== null) clean.set(name, (name === 'ref' ? handle : /^[\w.~-]{1,200}$/).test(value) ? value : '');
  }
  return '/' + path + (clean.size ? '?' + clean : '');
}
