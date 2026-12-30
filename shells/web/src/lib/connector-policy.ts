// SPDX-License-Identifier: MPL-2.0
import { connectorRequestOrigin, FIXED_CONNECT_ORIGINS, headerApprovesConnector, NATIVE_PROVIDER_ORIGINS, parseConnectorOrigins } from '../../../../packages/core/src/connector-origins.ts';

export class ConnectorOriginError extends Error {
  constructor() {
    super('Connector origin is not configured. Ask your operator to approve this host, then save your work before reopening.');
    this.name = 'ConnectorOriginError';
  }
}

export const nativeConnectorOrigins = (): string[] => [...NATIVE_PROVIDER_ORIGINS,
  ...parseConnectorOrigins(import.meta.env?.VITE_CONNECTOR_ORIGINS ?? '')];

/** Read same-origin deployment headers before sending any connector credentials. */
export function createConnectorGuard(readPolicy: () => Promise<string>, native = false, configured: readonly string[] = []): (url: string) => Promise<void> {
  const fixed: readonly string[] = native ? NATIVE_PROVIDER_ORIGINS : FIXED_CONNECT_ORIGINS;
  const approved = parseConnectorOrigins(configured.filter(origin => !fixed.includes(origin)).join(' '));
  return async url => {
    const origin = connectorRequestOrigin(url);
    if (fixed.includes(origin) || (native && approved.includes(origin))) return;
    if (!native && headerApprovesConnector(await readPolicy().catch(() => ''), origin)) return;
    throw new ConnectorOriginError();
  };
}

let cached: { until: number; value: Promise<string | null> } | undefined;
/** This site's own policy header: '' when it sends none, null when it could not be read. */
async function deploymentPolicy(): Promise<string | null> {
  if (cached && cached.until > Date.now()) return cached.value;
  const value = (async () => {
    if (typeof location === 'undefined') return '';
    const response = await fetch(new URL('index.html', new URL(import.meta.env?.BASE_URL ?? '/', location.href)), {
      method: 'HEAD', credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    return response.ok ? response.headers.get('Content-Security-Policy') ?? '' : null;
  })().catch(() => null);
  cached = { until: Date.now() + 30000, value };
  return value;
}

export const approveWebConnector = createConnectorGuard(async () => (await deploymentPolicy()) ?? '');

/**
 * The hosts this copy of Lolly may contact beyond the fixed list: the ones its builder or
 * operator approved. Settings reads this to leave out a service whose connect button could
 * only fail. Null when the site's policy could not be read in time, so nothing is claimed.
 */
export async function approvedExtraOrigins(native: boolean, readPolicy: () => Promise<string | null> = deploymentPolicy, waitMs = 1500): Promise<string[] | null> {
  const fixed: readonly string[] = native ? NATIVE_PROVIDER_ORIGINS : FIXED_CONNECT_ORIGINS;
  if (native) return nativeConnectorOrigins().filter(origin => !fixed.includes(origin));
  const header = await Promise.race([readPolicy().catch(() => null), new Promise<null>(resolve => { setTimeout(() => resolve(null), waitMs); })]);
  if (header === null) return null;
  // The guard compares normalised origins, so a host written with capitals, a slash or
  // port 443 is approved. Read the same way, or its service would be left out here.
  const named = (header.match(/https:\/\/[^\s;,]+/gi) ?? []).flatMap(source => {
    try { return parseConnectorOrigins(source); } catch { return []; }
  });
  return [...new Set(named)].filter(origin => !fixed.includes(origin) && headerApprovesConnector(header, origin));
}
