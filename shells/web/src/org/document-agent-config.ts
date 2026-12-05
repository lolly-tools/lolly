// SPDX-License-Identifier: MPL-2.0
/** A copied connection delegates one document; the key stays out of device storage. */
let available = false;
export function setAgentInviteAvailability(member: boolean, path: unknown): void { available = member && path === '/api/workspace/mcp'; }
export function orgAgentInvitesEnabled(): boolean { return available; }

/** An account invitation acts for the person across the instance. It needs no live document room,
 *  so an instance announces it separately (`accountAgentPath`); an older instance never does. */
let accountAvailable = false;
export function setAccountAgentAvailability(member: boolean, path: unknown): void { accountAvailable = member && path === '/api/workspace/mcp'; }
export function orgAccountAgentInvitesEnabled(): boolean { return accountAvailable; }

/** The MCP settings to paste. `name` is the server's name in the client: one document, or the person's account. */
export function agentConnection(endpoint: string, secret: string, expectedEndpoint: string, name: 'lolly_document' | 'lolly_account' = 'lolly_document'): string {
  if (endpoint !== expectedEndpoint || !/^lwa_[A-Za-z0-9_-]{43}$/.test(secret)) throw new Error('Invalid agent connection');
  return JSON.stringify({ mcpServers: { [name]: { type: 'http', url: endpoint, headers: { Authorization: `Bearer ${secret}` } } } }, null, 2);
}

/** A revoked invitation stays visible as a receipt of the access change. */
export function agentInviteState(agent: { revokedAt?: string; expiresAt: string; connected: boolean }, now = Date.now()): 'revoked' | 'expired' | 'connected' | 'ready' {
  if (agent.revokedAt) return 'revoked';
  if (!Number.isFinite(Date.parse(agent.expiresAt)) || Date.parse(agent.expiresAt) <= now) return 'expired';
  return agent.connected ? 'connected' : 'ready';
}
