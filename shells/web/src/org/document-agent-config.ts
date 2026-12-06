// SPDX-License-Identifier: MPL-2.0
/** A copied connection delegates one document, project, or account; the key stays out of device storage. */
let available = false;
export function setAgentInviteAvailability(member: boolean, path: unknown): void { available = member && path === '/api/workspace/mcp'; }
export function orgAgentInvitesEnabled(): boolean { return available; }

/** An account invitation acts for the person across the instance. It needs no live document room,
 *  so an instance announces it separately (`accountAgentPath`); an older instance never does. */
let accountAvailable = false;
export function setAccountAgentAvailability(member: boolean, path: unknown): void { accountAvailable = member && path === '/api/workspace/mcp'; }
export function orgAccountAgentInvitesEnabled(): boolean { return accountAvailable; }

export type AgentServerName = 'lolly_document' | 'lolly_project' | 'lolly_account';
export type AgentClientPreset = 'claude' | 'codex' | 'cursor' | 'antigravity';

function validateAgentEndpoint(endpoint: string, secret: string, expectedEndpoint: string): void {
  if (endpoint !== expectedEndpoint || !/^lwa_[A-Za-z0-9_-]{43}$/.test(secret)) {
    throw new Error('Invalid agent connection');
  }
}

/** The MCP settings to paste. `name` is the server's name in the client: one document, a project, or the person's account. */
export function agentConnection(endpoint: string, secret: string, expectedEndpoint: string, name: AgentServerName = 'lolly_document'): string {
  validateAgentEndpoint(endpoint, secret, expectedEndpoint);
  return JSON.stringify({ mcpServers: { [name]: { type: 'http', url: endpoint, headers: { Authorization: `Bearer ${secret}` } } } }, null, 2);
}

/** Format a 1-click setup snippet for Claude Code, Codex, Cursor, or Antigravity. */
export function agentClientConfigSnippet(
  client: AgentClientPreset,
  endpoint: string,
  secret: string,
  expectedEndpoint: string,
  name: AgentServerName = 'lolly_account',
): string {
  validateAgentEndpoint(endpoint, secret, expectedEndpoint);
  if (client === 'claude') {
    return `claude mcp add --transport http ${name} ${JSON.stringify(endpoint)} --header ${JSON.stringify(`Authorization: Bearer ${secret}`)}`;
  }
  if (client === 'codex') {
    return `[mcp_servers.${name}]\nurl = ${JSON.stringify(endpoint)}\nhttp_headers = { Authorization = ${JSON.stringify(`Bearer ${secret}`)} }`;
  }
  if (client === 'antigravity') {
    return JSON.stringify({ mcpServers: { [name]: { serverUrl: endpoint, headers: { Authorization: `Bearer ${secret}` } } } }, null, 2);
  }
  return JSON.stringify({ mcpServers: { [name]: { url: endpoint, headers: { Authorization: `Bearer ${secret}` } } } }, null, 2);
}

/** A revoked invitation stays visible as a receipt of the access change. */
export function agentInviteState(agent: { revokedAt?: string; expiresAt: string; connected: boolean }, now = Date.now()): 'revoked' | 'expired' | 'connected' | 'ready' {
  if (agent.revokedAt) return 'revoked';
  if (!Number.isFinite(Date.parse(agent.expiresAt)) || Date.parse(agent.expiresAt) <= now) return 'expired';
  return agent.connected ? 'connected' : 'ready';
}
