// SPDX-License-Identifier: MPL-2.0
function ceremonyPath(path: string) {
  return /^(#\/join(?:-reply)?)(?:\/|$)/.exec(path)?.[1];
}

export function validArrivalId(id: string): boolean {
  return id !== '.' && id !== '..' && /^[\w.~-]{1,200}$/.test(id);
}

/** Classify the destination, never the person's rights. Work resolves those on each read. */
export function arrivalIntent(hash: string) {
  const [path = '', query] = hash.split('?');
  if (ceremonyPath(path)) return 'room';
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
  const [original = '', raw] = route.split('?');
  const path = ceremonyPath(original);
  const query = new URLSearchParams(raw);
  if (path) {
    const field = path === '#/join' ? 'inv' : query.has('ans') ? 'ans' : 'sig';
    if (query.has(field)) {
      const ref = crypto.randomUUID();
      const value = JSON.stringify({ path, field, token: query.get(field), until: Date.now() + lifetime });
      pending = { ref, value };
      try { win.sessionStorage.setItem(key(ref), value); } catch { /* in memory only */ }
      query.set('ref', ref);
    }
  }
  const safe = arrivalReturn('/' + (path ?? original) + '?' + query);
  if (safe !== pathname + search + hash) win.history.replaceState(win.history.state, '', safe);
}

/** Only the ceremony consumer sees the credential. A missing handle is a damaged
 * invitation, never an invitation to start a different task. */
export function ceremonyParams(win: Window, path: string, params: string): string {
  const ref = new URLSearchParams(params).get('ref');
  const route = ceremonyPath(path);
  if (!route || ref === null) return '';
  const field = route === '#/join' ? 'inv' : 'ans';
  if (handle.test(ref)) {
    try {
      const stored = pending?.ref === ref ? pending.value : win.sessionStorage.getItem(key(ref));
      const item = JSON.parse(stored || 'null');
      if (item?.path === route && item.until > Date.now() && typeof item.token === 'string') {
        pending = { ref, value: stored ?? '' };
        try { win.sessionStorage.removeItem(key(ref)); } catch { /* tab storage blocked */ }
        const name = field === 'ans' && item.field === 'sig' ? 'sig' : field;
        return new URLSearchParams({ [name]: item.token }).toString();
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
  let path = ceremonyPath(encoded) ?? encoded;
  if (encoded.startsWith('#/team/') || encoded.startsWith('#/task/')) {
    try { path = decodeURIComponent(encoded); } catch { return encoded.startsWith('#/task/') ? '/#/task/' : '/#/team/'; }
  }
  const prefix = /^#\/(?:team\/(?:project\/)?|task\/)/.exec(path)?.[0];
  if (prefix && !validArrivalId(path.slice(prefix.length))) {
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
