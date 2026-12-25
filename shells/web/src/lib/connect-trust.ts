// SPDX-License-Identifier: MPL-2.0
/**
 * What a person is told before this app connects to a server: whose code runs, and what
 * that server receives. One sentence for every way in, so the connect sheet and a
 * workspace file (lib/drop-router.ts) cannot say different things.
 */
import { tRaw } from '../i18n.ts';

/** Plain text; a caller that writes markup escapes the text first. */
export function connectTrustWarning(): string {
  return tRaw('Connect only to a server you trust. Its tools run with the same trust as the ones built into Lolly. While you are signed in, it receives what you save or share there, and counts of the tools you use and the files you export.');
}

/** The same warning for a file that carries a server address, naming the server. */
export function fileConnectWarning(server: string): string {
  return `${tRaw('This file connects Lolly to {server}.', { server })} ${connectTrustWarning()}`;
}
