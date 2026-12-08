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

  const topRow = makeNode('div', undefined, 'org-account-agents-head');
  const heading = makeNode('h3', tRaw('My Agents'), 'org-account-agents-title');
  const addBtn = makeNode('button', tRaw('Add agent'), 'btn btn--sm');
  addBtn.type = 'button';
  addBtn.dataset.act = 'account-agent-add';
  const spark = iconNode('aiSpark');
  if (spark) addBtn.prepend(spark);
  topRow.append(heading, addBtn);

  const hint = makeNode('p', tRaw('Agents connected to your account act under your permissions and can be messaged or revoked at any time.'), 'profile-appearance-sub');
  const list = makeNode('ul', undefined, 'org-account-agents-list');
  const status = makeNode('p', undefined, 'profile-appearance-sub org-settings-status');
  status.setAttribute('role', 'status');
  status.hidden = true;

  box.append(topRow, hint, list, status);
  into.append(box);

  const isCurrent = (): boolean => box.isConnected && base === getInstanceBase();
  const say = (msg: string, error = false): void => {
    status.textContent = msg;
    status.classList.toggle('is-error', error);
    status.hidden = !msg;
    if (msg) announce(msg, { assertive: error });
  };

  addBtn.addEventListener('click', () => {
    void import('./document-agents.ts').then(m => m.openUnifiedAgentSheet({ scope: 'workspace' }, isCurrent).then(() => load()));
  });

  function renderAgentItem(agent: AccountAgentRow): HTMLLIElement {
    const li = makeNode('li', undefined, 'store-manage--row');
    li.dataset.agentId = agent.id;
    const info = makeNode('div', undefined, 'org-settings-row-info');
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
    const sub = makeNode('div', parts.join(' · '), 'profile-appearance-sub org-settings-row-detail');
    info.append(title, sub);
    li.append(info);

    const actions = makeNode('div', undefined, 'org-account-agents-actions');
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
