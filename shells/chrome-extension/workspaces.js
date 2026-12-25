// SPDX-License-Identifier: MPL-2.0
// Workspaces a person approved: Lolly at an address other than the built-in origin.
//
// The list holds exact origins. Approving one lets that page ask for a reading; each
// reading still needs its own Approve once. The worker checks the list on every request,
// so a page left open after its workspace was removed is refused.
const WORKSPACES_KEY = 'lolly-workspaces';
const MAX_WORKSPACES = 20;
const WORKSPACE_SCRIPTS = Object.freeze([
  { id: 'lolly-workspace-announce', js: ['inpage.js'], world: 'MAIN' },
  { id: 'lolly-workspace-relay', js: ['policy.js', 'workspace-relay.js', 'content.js'], world: 'ISOLATED' },
]);

async function readWorkspaces() {
  const list = (await chrome.storage.local.get(WORKSPACES_KEY))?.[WORKSPACES_KEY];
  return Array.isArray(list) ? list.filter(origin => typeof origin === 'string') : [];
}

async function isRelayOrigin(origin) {
  return LOLLY_RELAY_ORIGINS.includes(origin) || (await readWorkspaces()).includes(origin);
}

async function registerWorkspaces(origins) {
  const ids = WORKSPACE_SCRIPTS.map(script => script.id);
  const present = await chrome.scripting.getRegisteredContentScripts({ ids });
  if (present.length) await chrome.scripting.unregisterContentScripts({ ids: present.map(script => script.id) });
  if (!origins.length) return;
  await chrome.scripting.registerContentScripts(WORKSPACE_SCRIPTS.map(script => ({
    ...script, matches: origins.map(origin => `${origin}/*`), runAt: 'document_start', allFrames: false,
  })));
}

// One change at a time: two overlapping writes would each start from the same list.
let workspaceWork = Promise.resolve();
function changeWorkspaces(change) {
  const run = workspaceWork.then(async () => {
    const before = await readWorkspaces();
    const after = await change(before);
    await chrome.storage.local.set({ [WORKSPACES_KEY]: after });
    await registerWorkspaces(after);
    return after;
  });
  workspaceWork = run.catch(() => {});
  return run;
}

const hasSiteAccess = origin => chrome.permissions.contains({ origins: [workspacePermission(origin)] });

/** Drop a workspace whose site access was taken away in Chrome, and restore the
 *  registrations, which Chrome clears when the extension updates. */
function syncWorkspaces() {
  return changeWorkspaces(async (list) => {
    const kept = [];
    for (const origin of list) if (await hasSiteAccess(origin)) kept.push(origin);
    return kept;
  });
}

async function addWorkspace(raw) {
  const origin = workspaceOrigin(raw);
  if (LOLLY_RELAY_ORIGINS.includes(origin)) throw new Error(`${origin} already works with this extension.`);
  if (!(await hasSiteAccess(origin))) throw new Error('Chrome did not grant access to that address.');
  return changeWorkspaces((list) => {
    if (list.includes(origin)) return list;
    if (list.length >= MAX_WORKSPACES) throw new Error(`Remove a workspace first. The limit is ${MAX_WORKSPACES}.`);
    return [...list, origin];
  });
}

async function removeWorkspace(origin) {
  const list = await changeWorkspaces(before => before.filter(item => item !== origin));
  // The permission is per host, so another workspace on the same host keeps it.
  const pattern = workspacePermission(origin);
  if (!list.some(item => workspacePermission(item) === pattern)) {
    await chrome.permissions.remove({ origins: [pattern] }).catch(() => {});
  }
  return list;
}

function assertWorkspacesPage(sender) {
  const page = chrome.runtime.getURL('workspaces.html');
  const url = String(sender?.url ?? '').split(/[?#]/)[0];
  if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 || url !== page) {
    throw new Error('Use the extension Workspaces page.');
  }
}

chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (!['lolly-workspaces/list', 'lolly-workspaces/add', 'lolly-workspaces/remove'].includes(msg?.type)) return;
  const answer = async () => {
    assertWorkspacesPage(sender);
    if (msg.type === 'lolly-workspaces/add') return addWorkspace(msg.origin);
    if (msg.type === 'lolly-workspaces/remove') return removeWorkspace(workspaceOrigin(msg.origin));
    return readWorkspaces();
  };
  answer().then(
    workspaces => respond({ ok: true, builtIn: [...LOLLY_RELAY_ORIGINS], workspaces }),
    error => respond({ ok: false, error: String(error.message) }),
  );
  return true;
});

chrome.action.onClicked.addListener((tab) => {
  const page = new URL(chrome.runtime.getURL('workspaces.html'));
  try { page.searchParams.set('origin', workspaceOrigin(tab?.url)); } catch { /* not a page a workspace can use */ }
  void chrome.tabs.create({ url: page.href });
});
chrome.permissions.onRemoved.addListener(() => { void syncWorkspaces().catch(() => {}); });
chrome.runtime.onInstalled.addListener(() => { void syncWorkspaces().catch(() => {}); });
chrome.runtime.onStartup.addListener(() => { void syncWorkspaces().catch(() => {}); });
