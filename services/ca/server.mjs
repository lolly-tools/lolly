// SPDX-License-Identifier: MPL-2.0
/**
 * Local dev server: `node services/ca/server.mjs` (default :8787 - the Vite
 * dev proxy forwards /api/ca here). Same handler Vercel runs; env comes from
 * the shell or the repository's `pnpm run ca:dev` private-environment loader.
 */

import { createHttpLifecycle, createWriteTracker } from '../shared/http-lifecycle.mjs';
import { createCaHandler } from './handler.mjs';
import { configuredProviders } from './lib/oidc.mjs';
import { issuerMode } from './lib/managed-enroll.mjs';

const nodeParts = /^v?(\d+)\.(\d+)\.(\d+)/.exec(process.versions.node);
if (nodeParts) {
  const [maj, min, pat] = [Number(nodeParts[1]), Number(nodeParts[2]), Number(nodeParts[3])];
  const floor = maj === 22 ? [23, 5] : maj === 24 ? [22, 3] : maj === 26 ? [15, 1] : null;
  const ok = floor ? min > floor[0] || (min === floor[0] && pat >= floor[1]) : maj > 26;
  if (!ok) {
    console.error(`lolly-ca: Node ${maj}.${min}.${pat} is no longer accepted (CVE-2026-143945, CVE-2026-123864, CVE-2026-111497). Use Node 22.23.5+, 24.22.3+, or 26.15.1+.`);
    process.exit(1);
  }
}

const port = Number(process.env.PORT || 8787);

const configured = configuredProviders(process.env);
const providers = Object.entries(configured)
  .filter(([, on]) => on)
  .map(([name]) => name);
if (process.env.CA_DEV_FAKE_PROVIDER === '1') providers.push('dev (fake)');

const writes = createWriteTracker();
const lifecycle = createHttpLifecycle({
  handler: createCaHandler(process.env, { onWrite: writes.begin }),
  writes,
  unmeteredHealthPaths: ['/api/ca/health'],
});
lifecycle.installSignalHandlers();
lifecycle.server.listen(port, () => {
  console.log(`lolly-ca listening on http://localhost:${port}/api/ca`);
  console.log(`  providers: ${providers.length ? providers.join(', ') : 'none configured'}`);
  if (!process.env.CA_SERVICE_SECRET)
    console.warn('  WARNING: CA_SERVICE_SECRET is not set - auth and enrollment will fail');
  let mode;
  try { mode = issuerMode(process.env); } catch { console.warn('  Certificate issuer mode is not configured'); }
  if (mode === 'legacy-root' && (!process.env.CA_ROOT_CERT_PEM || !process.env.CA_ROOT_KEY_PEM)) {
    console.warn(
      '  WARNING: CA root is not configured - /enroll will fail (run scripts/gen-root.mjs)'
    );
  }
});
