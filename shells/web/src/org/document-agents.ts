// SPDX-License-Identifier: MPL-2.0
/**
 * Unified Add & Manage Agents sheet: invite and manage agents across the whole
 * workspace, the current project, the current document, or on-device MCP.
 */
import '../styles/parts/team-projects.css';
import { mountModal } from '../components/modal.ts';
import { instanceFetch, instancePath, getInstanceBase } from '../lib/instance.ts';
import type { IconName } from '../lib/icons.ts';
import { iconNode } from '../lib/icon-node.ts';
import { tRaw } from '../i18n.ts';
import {
  agentClientConfigSnippet,
  agentConnection,
  agentInviteState,
  orgAccountAgentInvitesEnabled,
  orgAgentInvitesEnabled,
  type AgentClientPreset,
  type AgentServerName,
} from './document-agent-config.ts';
import { openUnifiedThreadsDrawer, type AgentSheetScope, type OpenAgentSheetOptions } from '../lib/workspace-social.ts';

interface AgentRecord {
  id: string;
  label: string;
  role: 'viewer' | 'editor';
  actingFor?: string;
  expiresAt: string;
  revokedAt?: string;
  connected?: boolean;
  canRevoke: boolean;
}

interface AgentListing {
  enabled: boolean;
  canInvite?: boolean;
  canEdit?: boolean;
  agents: AgentRecord[];
}

interface ScopeContext {
  scope: AgentSheetScope;
  projectId: string | null;
  sessionId: string | null;
}

let openDialog: HTMLDialogElement | undefined;
let fieldSeq = 0;

function makeEl<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = tRaw(text);
  return el;
}

function makeBtn(text: string, symbol?: IconName, primary = false): HTMLButtonElement {
  const el = makeEl('button', primary ? 'btn btn--sm btn--primary' : 'btn btn--sm');
  el.type = 'button';
  const glyph = symbol && iconNode(symbol);
  if (glyph) el.append(glyph);
  el.append(document.createTextNode(tRaw(text)));
  return el;
}

function makeField(labelText: string, control: HTMLElement): HTMLElement {
  const wrap = makeEl('div', 'document-agent-field');
  const label = makeEl('label', '', labelText);
  control.id = `agent-field-${++fieldSeq}`;
  label.htmlFor = control.id;
  wrap.append(label, control);
  return wrap;
}

function detectRouteContext(opts: OpenAgentSheetOptions): ScopeContext {
  const hash = typeof location !== 'undefined' ? location.hash : '';
  let projectId = opts.projectId ?? null;
  let sessionId = opts.sessionId ?? null;
  if (!sessionId && hash.startsWith('#/team/')) {
    sessionId = decodeURIComponent(hash.slice('#/team/'.length).split('?')[0] ?? '') || null;
  }
  if (!projectId && hash.startsWith('#/p?')) {
    const params = new URLSearchParams(hash.slice('#/p?'.length));
    projectId = params.get('team');
  }
  const preferred: AgentSheetScope = opts.scope
    ?? (sessionId && orgAgentInvitesEnabled() ? 'document'
      : projectId ? 'project'
        : orgAccountAgentInvitesEnabled() ? 'workspace' : 'device');
  return { scope: preferred, projectId, sessionId };
}

function scopeEndpoint(ctx: ScopeContext): { path: string; serverName: AgentServerName } | null {
  if (ctx.scope === 'workspace') return { path: '/api/v1/me/agents', serverName: 'lolly_account' };
  if (ctx.scope === 'project' && ctx.projectId) {
    return { path: `/api/v1/projects/${encodeURIComponent(ctx.projectId)}/agents`, serverName: 'lolly_project' };
  }
  if (ctx.scope === 'document' && ctx.sessionId) {
    return { path: `/api/v1/sessions/${encodeURIComponent(ctx.sessionId)}/agents`, serverName: 'lolly_document' };
  }
  return null;
}

function scopeHintText(scope: AgentSheetScope): string {
  if (scope === 'workspace') {
    return 'Your agent acts on your behalf across this workspace. Its access cannot exceed yours, and you can revoke access at any time.';
  }
  if (scope === 'project') {
    return 'Your agent acts on your behalf inside this shared project and its folders. You can revoke access at any time.';
  }
  if (scope === 'document') {
    return 'Your agent acts on your behalf in this document alongside live collaborators. You can revoke access at any time.';
  }
  return 'Connect a local agent on this computer using Lolly MCP, with undoable edits in your history.';
}

function scopeInstructions(scope: AgentSheetScope, connectionJson: string): string {
  if (scope === 'workspace') {
    return `Connect to Lolly using this MCP configuration. This invitation acts under my identity across my Lolly workspace, with my permissions. Start with read_profile, then list_projects and list_tools.\n\n${connectionJson}`;
  }
  if (scope === 'project') {
    return `Connect to Lolly using this MCP configuration. This invitation acts under my identity inside this shared project. Start with read_project, inspect folders and sessions, and respect live editing claims.\n\n${connectionJson}`;
  }
  return `Connect to Lolly using this MCP configuration. This invitation acts under my identity in one document. Read the document and its editing claims before making small changes.\n\n${connectionJson}`;
}

function renderAgentRows(
  list: HTMLElement,
  agents: readonly AgentRecord[],
  onRevoke: (agent: AgentRecord, btn: HTMLButtonElement) => void,
  onMessage: (agent: AgentRecord) => void,
): void {
  list.replaceChildren();
  if (!agents.length) {
    list.append(makeEl('p', 'muted', 'No agents invited in this scope yet.'));
    return;
  }
  for (const agent of agents) {
    const row = makeEl('div', 'document-agent-row');
    const avatar = makeEl('span', 'document-agent-avatar');
    const glyph = iconNode('aiSpark');
    if (glyph) avatar.append(glyph);
    avatar.setAttribute('aria-hidden', 'true');
    const info = makeEl('div', 'document-agent-info');
    const name = makeEl('strong', '', agent.label);
    const state = agentInviteState({ ...agent, connected: !!agent.connected });
    const stateText = { ready: 'Ready to connect', connected: 'Connected', expired: 'Expired', revoked: 'Revoked' }[state];
    info.append(name, makeEl('p', 'muted', `${agent.role === 'editor' ? 'Editor' : 'Viewer'} · ${stateText}`));
    if (agent.actingFor) info.append(makeEl('p', 'muted', `Acts for ${agent.actingFor}`));
    const expDate = new Date(agent.expiresAt);
    if (Number.isFinite(expDate.getTime())) info.append(makeEl('p', 'muted', `Expires ${expDate.toLocaleString()}`));
    row.append(avatar, info);

    const actions = makeEl('div', 'team-project-actions');
    if (state === 'connected' || state === 'ready') {
      const msgBtn = makeBtn('Message', 'messageCircle');
      msgBtn.addEventListener('click', () => onMessage(agent));
      actions.append(msgBtn);
    }
    if (agent.canRevoke && state !== 'revoked' && state !== 'expired') {
      const revokeBtn = makeBtn('Revoke', 'close');
      revokeBtn.title = tRaw('Disconnect this agent and invalidate its key');
      revokeBtn.addEventListener('click', () => onRevoke(agent, revokeBtn));
      actions.append(revokeBtn);
    }
    if (actions.childElementCount) row.append(actions);
    list.append(row);
  }
}

function buildDeviceSection(copyText: (value: string, label: string) => Promise<void>): HTMLElement {
  const box = makeEl('section', 'document-agent-device');
  box.append(
    makeEl('h3', '', 'On-device MCP setup'),
    makeEl('p', 'muted', 'Run the local Lolly MCP server on your computer so Claude Code, Codex, Cursor, or Antigravity can work on local files and pair with open tabs.'),
  );
  const cmdRow = makeEl('div', 'team-project-actions');
  const presets: ReadonlyArray<[string, string]> = [
    ['Claude Code', 'claude mcp add lolly -- npx -y @lolly-tools/cli mcp'],
    ['Codex', '[mcp_servers.lolly]\ncommand = "npx"\nargs = ["-y", "@lolly-tools/cli", "mcp"]'],
    ['Cursor', JSON.stringify({ mcpServers: { lolly: { command: 'npx', args: ['-y', '@lolly-tools/cli', 'mcp'] } } }, null, 2)],
    ['Antigravity', JSON.stringify({ mcpServers: { lolly: { command: 'npx', args: ['-y', '@lolly-tools/cli', 'mcp'] } } }, null, 2)],
  ];
  for (const [title, snippet] of presets) {
    const btn = makeBtn(title, 'clipboard');
    btn.addEventListener('click', () => { void copyText(snippet, title); });
    cmdRow.append(btn);
  }
  box.append(cmdRow);
  return box;
}

interface SetupCardHandle {
  section: HTMLElement;
  copyMcp: HTMLButtonElement;
  show(endpoint: string, secret: string, serverName: AgentServerName, scope: AgentSheetScope): void;
  hide(): void;
}

function buildSetupSection(copyText: (value: string, label: string) => Promise<void>): SetupCardHandle {
  let secretValue = '', endpointValue = '', serverName: AgentServerName = 'lolly_account', activeScope: AgentSheetScope = 'workspace';
  const setup = makeEl('section', 'document-agent-setup');
  setup.hidden = true;
  setup.setAttribute('aria-label', tRaw('Agent connection'));
  const endpointInput = makeEl('input', 'field-input'); endpointInput.readOnly = true;
  const keyInput = makeEl('input', 'field-input'); keyInput.type = 'password'; keyInput.readOnly = true; keyInput.autocomplete = 'off';
  const revealWrap = makeEl('label', 'document-agent-reveal');
  const revealBox = makeEl('input', 'field-check'); revealBox.type = 'checkbox';
  revealBox.addEventListener('change', () => { keyInput.type = revealBox.checked ? 'text' : 'password'; });
  revealWrap.append(revealBox, document.createTextNode(tRaw('Show connection key')));

  const presetActions = makeEl('div', 'team-project-actions');
  const expectedEndpoint = () => new URL(instancePath('/api/workspace/mcp'), location.href).href;
  const presets: ReadonlyArray<[AgentClientPreset, string]> = [
    ['claude', 'Claude Code'],
    ['codex', 'Codex'],
    ['cursor', 'Cursor'],
    ['antigravity', 'Antigravity'],
  ];
  for (const [presetId, presetLabel] of presets) {
    const btn = makeBtn(presetLabel, 'clipboard');
    btn.addEventListener('click', () => {
      if (!secretValue || !endpointValue) return;
      void copyText(agentClientConfigSnippet(presetId, endpointValue, secretValue, expectedEndpoint(), serverName), presetLabel);
    });
    presetActions.append(btn);
  }
  const copyMcp = makeBtn('Copy MCP JSON', 'clipboard');
  copyMcp.addEventListener('click', () => {
    if (!secretValue || !endpointValue) return;
    void copyText(agentConnection(endpointValue, secretValue, expectedEndpoint(), serverName), 'MCP JSON');
  });
  const copyPrompt = makeBtn('Copy instructions', 'clipboard');
  copyPrompt.addEventListener('click', () => {
    if (!secretValue || !endpointValue) return;
    const json = agentConnection(endpointValue, secretValue, expectedEndpoint(), serverName);
    void copyText(scopeInstructions(activeScope, json), 'agent instructions');
  });
  presetActions.append(copyMcp, copyPrompt);
  setup.append(
    makeEl('h3', '', 'Connect your agent (1-click copy)'),
    makeEl('p', 'muted', 'The key is shown once. Copy a client preset or MCP JSON privately to your agent.'),
    makeField('MCP endpoint', endpointInput),
    makeField('Connection key', keyInput),
    revealWrap,
    presetActions,
  );
  return {
    section: setup,
    copyMcp,
    show(endpoint, secret, name, scope) {
      agentConnection(endpoint, secret, expectedEndpoint(), name);
      endpointValue = endpoint; secretValue = secret; serverName = name; activeScope = scope;
      endpointInput.value = endpoint; keyInput.value = secret; setup.hidden = false;
    },
    hide() {
      endpointValue = ''; secretValue = ''; keyInput.value = ''; endpointInput.value = ''; setup.hidden = true;
    },
  };
}

/** Open the unified Add & Manage Agents modal with scope tabs and 1-click client presets. */
export async function openUnifiedAgentSheet(opts: OpenAgentSheetOptions = {}, isCurrent: () => boolean = () => true): Promise<void> {
  if (openDialog?.isConnected) return;
  const ctx = detectRouteContext(opts);
  const base = getInstanceBase();
  const abort = new AbortController();
  let busy = false;
  let setupCard: SetupCardHandle | undefined;

  const modal = mountModal('', {
    className: 'modal team-invite-dialog document-agents',
    ariaLabel: tRaw('Add or manage agents'),
    onClose: () => { openDialog = undefined; setupCard?.hide(); abort.abort(); },
  });
  openDialog = modal.el;
  const current = (): boolean => modal.el.isConnected && isCurrent() && base === getInstanceBase();

  const header = makeEl('header', 'team-project-head');
  const heading = makeEl('h2', 'modal-title', 'Add your agent');
  const close = makeBtn('Close');
  close.addEventListener('click', () => modal.close());
  header.append(heading, close);

  const scopeTabs = makeEl('div', 'team-project-tabs');
  scopeTabs.setAttribute('role', 'tablist');
  scopeTabs.setAttribute('aria-label', tRaw('Agent access scope'));

  const hint = makeEl('p', 'muted', scopeHintText(ctx.scope));
  const status = makeEl('p', 'document-agent-status', '');
  status.setAttribute('role', 'status');

  const form = makeEl('form', 'document-agent-form');
  const labelInput = makeEl('input', 'field-input');
  labelInput.type = 'text'; labelInput.maxLength = 80; labelInput.required = true; labelInput.autocomplete = 'off';
  labelInput.placeholder = tRaw('e.g. Keynote assistant');
  const roleSelect = makeEl('select', 'field-select');
  const hoursSelect = makeEl('select', 'field-select');
  for (const [val, txt] of [['1', '1 hour'], ['24', '24 hours'], ['168', '7 days']]) {
    const opt = makeEl('option', '', txt!); opt.value = val!; hoursSelect.append(opt);
  }
  hoursSelect.value = '24';
  const submit = makeBtn('Create invitation', 'aiSpark', true);
  submit.type = 'submit';
  form.append(makeField('Agent name', labelInput), makeField('Access', roleSelect), makeField('Expires in', hoursSelect), submit);

  const copyText = async (value: string, clientName: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
      if (current()) status.textContent = tRaw('Copied {name} setup to clipboard.', { name: clientName });
    } catch {
      if (current()) status.textContent = tRaw('Clipboard unavailable. Select the connection details to copy them.');
    }
  };
  setupCard = buildSetupSection(copyText);
  const deviceSection = buildDeviceSection(copyText);
  const remoteSection = makeEl('div', 'document-agent-remote');
  const refresh = makeBtn('Refresh', 'refresh');
  const list = makeEl('section', 'document-agent-list');
  list.setAttribute('aria-label', tRaw('Invited agents'));
  remoteSection.append(form, setupCard.section, makeEl('h3', '', 'Agents with access'), refresh, list);

  const availableScopes: Array<{ id: AgentSheetScope; label: string; enabled: boolean }> = [
    { id: 'workspace', label: 'Whole workspace', enabled: orgAccountAgentInvitesEnabled() },
    { id: 'project', label: 'Current project', enabled: Boolean(ctx.projectId) },
    { id: 'document', label: 'Current document', enabled: Boolean(ctx.sessionId) && orgAgentInvitesEnabled() },
    { id: 'device', label: 'On-device', enabled: true },
  ];
  if (!availableScopes.some(s => s.id === ctx.scope && s.enabled)) {
    ctx.scope = availableScopes.find(s => s.enabled)?.id ?? 'device';
  }

  const tabButtons = new Map<AgentSheetScope, HTMLButtonElement>();
  for (const entry of availableScopes) {
    if (!entry.enabled) continue;
    const tab = makeBtn(entry.label);
    tab.classList.add('btn--ghost');
    tab.setAttribute('role', 'tab');
    tab.dataset.agentScope = entry.id;
    tab.addEventListener('click', () => {
      if (busy || ctx.scope === entry.id) return;
      ctx.scope = entry.id;
      setupCard?.hide();
      syncScopeTabs();
      void loadScope();
    });
    tabButtons.set(entry.id, tab);
    scopeTabs.append(tab);
  }

  function syncScopeTabs(): void {
    hint.textContent = tRaw(scopeHintText(ctx.scope));
    for (const [id, btn] of tabButtons) {
      const selected = id === ctx.scope;
      btn.setAttribute('aria-selected', String(selected));
      btn.classList.toggle('is-active', selected);
    }
    const isDevice = ctx.scope === 'device';
    deviceSection.hidden = !isDevice;
    remoteSection.hidden = isDevice;
    if (isDevice) status.textContent = '';
  }

  async function requestScope(method: string, suffix = '', body?: unknown): Promise<Response> {
    const target = scopeEndpoint(ctx);
    if (!target) throw new Error('Unavailable scope');
    return instanceFetch(instancePath(target.path + suffix), {
      method, credentials: 'include', signal: abort.signal,
      headers: { 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  async function loadScope(): Promise<void> {
    if (ctx.scope === 'device') return;
    status.textContent = tRaw('Loading agent invitations…');
    form.hidden = true;
    try {
      const response = await requestScope('GET');
      if (!response.ok) throw new Error();
      const data = await response.json() as AgentListing;
      if (!current()) { modal.close(); return; }
      if (!data.enabled || !Array.isArray(data.agents)) throw new Error();
      const canEdit = ctx.scope === 'workspace' || !!data.canEdit;
      const prev = roleSelect.value;
      roleSelect.replaceChildren();
      for (const [val, txt] of [['viewer', 'Viewer'], ...(canEdit ? [['editor', 'Editor']] : [])]) {
        const opt = makeEl('option', '', txt!); opt.value = val!; roleSelect.append(opt);
      }
      roleSelect.value = prev === 'viewer' || !canEdit ? 'viewer' : 'editor';
      form.hidden = data.canInvite === false;
      renderAgentRows(list, data.agents, (agent, revokeBtn) => {
        if (busy) return;
        busy = true; revokeBtn.disabled = true;
        void requestScope('DELETE', `/${encodeURIComponent(agent.id)}`).then(async (r) => {
          if (!r.ok) throw new Error();
          if (current()) { status.textContent = tRaw('Agent access revoked.'); await loadScope(); }
        }).catch(() => {
          if (current()) status.textContent = tRaw('Could not revoke access. Refresh and try again.');
        }).finally(() => { busy = false; revokeBtn.disabled = false; });
      }, (agent) => {
        modal.close();
        openUnifiedThreadsDrawer({ filter: 'general', targetAgentId: agent.id, targetAgentName: agent.label });
      });
      if (status.textContent === tRaw('Loading agent invitations…')) status.textContent = '';
    } catch {
      if (current()) status.textContent = tRaw('Agent invitations could not be loaded. Try Refresh.');
    }
  }

  refresh.addEventListener('click', () => { if (!busy) void loadScope(); });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    const target = scopeEndpoint(ctx);
    if (!target) return;
    busy = true; submit.disabled = true;
    status.textContent = tRaw('Creating invitation…');
    try {
      const res = await requestScope('POST', '', { label: labelInput.value.trim(), role: roleSelect.value, hours: Number(hoursSelect.value) });
      if (!res.ok) throw new Error();
      const created = await res.json() as { secret: string; endpoint: string };
      if (!current()) { modal.close(); return; }
      setupCard?.show(created.endpoint, created.secret, target.serverName, ctx.scope);
      status.textContent = tRaw('Invitation ready. Choose your client below to copy setup.');
      await loadScope();
      setupCard?.copyMcp.focus();
    } catch {
      if (current()) status.textContent = tRaw('Invitation was not confirmed. Refresh the list before creating another.');
    } finally {
      busy = false; submit.disabled = false;
    }
  });

  modal.el.append(header, scopeTabs, hint, status, deviceSection, remoteSection);
  syncScopeTabs();
  close.focus();
  await loadScope();
}

/** Backwards-compatible entry point: `sessionId` invites to one document; `null` invites across the account. */
export async function openAgentInvites(sessionId: string | null, isCurrent: () => boolean): Promise<void> {
  const account = sessionId === null;
  if (!(account ? orgAccountAgentInvitesEnabled() : orgAgentInvitesEnabled())) return;
  await openUnifiedAgentSheet({ scope: account ? 'workspace' : 'document', sessionId }, isCurrent);
}
