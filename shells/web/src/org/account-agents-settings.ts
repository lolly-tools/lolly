// SPDX-License-Identifier: MPL-2.0
/**
 * My Agents section in `#/settings` (registered via `registerProfileSection`):
 * lists active account agents (`GET /api/v1/me/agents`), live connection status,
 * direct Message button, Add agent opener, and Revoke (`DELETE /api/v1/me/agents/:id`).
 */
import { announce } from '../a11y.ts';
import { tRaw } from '../i18n.ts';
import { iconNode } from '../lib/icon-node.ts';
import { getInstanceBase, instanceFetch, instancePath } from '../lib/instance.ts';
import { openUnifiedThreadsDrawer } from '../lib/workspace-social.ts';
import { agentInviteState, orgAccountAgentInvitesEnabled } from './document-agent-config.ts';

interface AccountAgentRow {
  id: string;
  label: string;
  role: 'viewer' | 'editor';
  actingFor?: string;
  expiresAt: string;
  revokedAt?: string;
  connected?: boolean;
  activity?: string;
  canRevoke: boolean;
}

interface AccountAgentsResponse {
  enabled?: boolean;
  agents?: AccountAgentRow[];
}

function makeNode<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export async function mountAccountAgentsSettings(into: HTMLElement): Promise<void> {
  if (!orgAccountAgentInvitesEnabled()) return;
  const base = getInstanceBase();
  const box = makeNode('div', undefined, 'org-account-agents');
  box.style.cssText = 'margin-top:12px;padding-top:12px;border-top:1px solid hsl(var(--border))';

  const topRow = makeNode('div');
  topRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap';
  const heading = makeNode('h3', tRaw('My Agents'));
  heading.style.cssText = 'margin:0;font-size:var(--fs-md);font-weight:650';
  const addBtn = makeNode('button', tRaw('Add agent'), 'btn btn--sm');
  addBtn.type = 'button';
  addBtn.dataset.act = 'account-agent-add';
  const spark = iconNode('aiSpark');
  if (spark) addBtn.prepend(spark);
  topRow.append(heading, addBtn);

  const hint = makeNode('p', tRaw('Agents connected to your account act under your permissions and can be messaged or revoked at any time.'), 'profile-appearance-sub');
  const list = makeNode('ul');
  list.style.cssText = 'list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px';
  const status = makeNode('p', undefined, 'profile-appearance-sub');
  status.setAttribute('role', 'status');
  status.hidden = true;

  box.append(topRow, hint, list, status);
  into.append(box);

  const isCurrent = (): boolean => box.isConnected && base === getInstanceBase();
  const say = (msg: string, error = false): void => {
    status.textContent = msg;
    status.style.color = error ? 'hsl(var(--destructive-text))' : '';
    status.hidden = !msg;
    if (msg) announce(msg, { assertive: error });
  };

  addBtn.addEventListener('click', () => {
    void import('./document-agents.ts').then(m => m.openUnifiedAgentSheet({ scope: 'workspace' }, isCurrent).then(() => load()));
  });

  function renderAgentItem(agent: AccountAgentRow): HTMLLIElement {
    const li = makeNode('li', undefined, 'store-manage--row');
    li.dataset.agentId = agent.id;
    const info = makeNode('div');
    info.style.cssText = 'min-width:0;flex:1 1 12rem';
    const title = makeNode('span', agent.label, 'store-manage-name');
    const state = agentInviteState({ ...agent, connected: !!agent.connected });
    const stateLabel = {
      connected: tRaw('Connected'),
      ready: tRaw('Ready to connect'),
      expired: tRaw('Expired'),
      revoked: tRaw('Revoked'),
    }[state];
    const parts = [
      agent.role === 'editor' ? tRaw('Editor') : tRaw('Viewer'),
      stateLabel,
      agent.activity ? agent.activity : '',
    ].filter(Boolean);
    const sub = makeNode('div', parts.join(' · '), 'profile-appearance-sub');
    sub.style.cssText = 'margin:2px 0 0;overflow-wrap:anywhere';
    info.append(title, sub);
    li.append(info);

    const actions = makeNode('div');
    actions.style.cssText = 'display:inline-flex;gap:6px;flex-wrap:wrap;align-items:center';
    if (state === 'connected' || state === 'ready') {
      const msgBtn = makeNode('button', tRaw('Message'), 'btn btn--sm btn--ghost');
      msgBtn.type = 'button';
      msgBtn.dataset.act = 'account-agent-message';
      msgBtn.addEventListener('click', () => {
        openUnifiedThreadsDrawer({ filter: 'general', targetAgentId: agent.id, targetAgentName: agent.label });
      });
      actions.append(msgBtn);
    }
    if (agent.canRevoke && state !== 'revoked' && state !== 'expired') {
      const revokeBtn = makeNode('button', tRaw('Revoke'), 'btn btn--sm');
      revokeBtn.type = 'button';
      revokeBtn.dataset.act = 'account-agent-revoke';
      revokeBtn.addEventListener('click', async () => {
        revokeBtn.disabled = true;
        try {
          const res = await instanceFetch(instancePath(`/api/v1/me/agents/${encodeURIComponent(agent.id)}`), {
            method: 'DELETE',
            credentials: 'include',
          });
          if (!res.ok) throw new Error();
          if (!isCurrent()) return;
          say(tRaw('Revoked {name}.', { name: agent.label }));
          await load();
        } catch {
          revokeBtn.disabled = false;
          if (isCurrent()) say(tRaw('Could not revoke {name}. Try again.', { name: agent.label }), true);
        }
      });
      actions.append(revokeBtn);
    }
    if (actions.childElementCount) li.append(actions);
    return li;
  }

  async function load(): Promise<void> {
    try {
      const res = await instanceFetch(instancePath('/api/v1/me/agents'), { credentials: 'include' });
      if (!isCurrent()) return;
      if (res.status === 404) { box.remove(); return; }
      if (!res.ok) throw new Error();
      const body = await res.json() as AccountAgentsResponse;
      if (!isCurrent()) return;
      if (!body.enabled || !Array.isArray(body.agents)) { box.remove(); return; }
      if (!body.agents.length) {
        list.replaceChildren(makeNode('li', tRaw('No active agents yet.'), 'profile-appearance-sub'));
        return;
      }
      list.replaceChildren(...body.agents.map(renderAgentItem));
    } catch {
      if (isCurrent()) say(tRaw('Could not load your agents. Try again.'), true);
    }
  }

  await load();
}
