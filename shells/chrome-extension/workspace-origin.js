// SPDX-License-Identifier: MPL-2.0
// The address rules for a workspace, shared by the worker and the Workspaces page.
const WORKSPACE_LOOPBACK = Object.freeze(['localhost', '127.0.0.1', '[::1]']);

/** The exact origin for what a person typed or the tab they were on. Throws in plain words. */
function workspaceOrigin(raw) {
  const text = String(raw ?? '').trim();
  if (!text || text.length > 2048) throw new Error('Enter the web address of your Lolly workspace.');
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`); }
  catch { throw new Error('Enter a complete web address, such as https://brand.example.com.'); }
  if (url.username || url.password) throw new Error('Leave the username and password out of the address.');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && WORKSPACE_LOOPBACK.includes(url.hostname))) {
    throw new Error('Use an https:// address. Plain http:// works only for this computer.');
  }
  if (url.hostname.includes('*')) throw new Error('Enter one exact address, without a wildcard.');
  return url.origin;
}

/** Chrome's site permission for an origin. It covers the host, on every port. */
function workspacePermission(origin) {
  const url = new URL(origin);
  return `${url.protocol}//${url.hostname}/*`;
}
