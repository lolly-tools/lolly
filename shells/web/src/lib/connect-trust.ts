// SPDX-License-Identifier: MPL-2.0
/**
 * What a person is told before this app connects to a server: whose code runs, and what
 * that server receives. One sentence for every way in, so the connect sheet and a
 * workspace file (lib/drop-router.ts) cannot say different things.
 */
import { tRaw } from '../i18n.ts';
import { toolsAreBundled } from './instance.ts';
import type { UrlProblem } from './instance-probe.ts';

/** Plain text; a caller that writes markup escapes the text first. */
export function connectTrustWarning(): string {
  return toolsAreBundled()
    ? tRaw('Connect only to a server you trust. While you are signed in, it receives what you save or share there, and counts of the tools you use and the files you export. Tools always come from this app.')
    : tRaw('Connect only to a server you trust. Its tools run with the same trust as the ones built into Lolly. While you are signed in, it receives what you save or share there, and counts of the tools you use and the files you export.');
}

/** The same warning for a file that carries a server address, naming the server. */
export function fileConnectWarning(server: string): string {
  return `${tRaw('This file connects Lolly to {server}.', { server })} ${connectTrustWarning()}`;
}

/** A refused address, in the reader's language. lib/instance.ts throws English on
 *  purpose (it has no i18n), so each field that takes an address words the reason here. */
export function addressProblemText(reason: UrlProblem): string {
  if (reason === 'not-https') return tRaw('Use an address that starts with https://');
  if (reason === 'credentials') return tRaw('Leave the user name and password out of the address.');
  return tRaw('That is not a web address. Check it and try again.');
}
