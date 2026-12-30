// SPDX-License-Identifier: MPL-2.0
/**
 * service-reach: what a service in Settings can do in THIS copy of Lolly.
 *
 * A row in Connected services promises that its button works. Two things can stop that:
 * a phone app without the sign-in registration a service asks for, and the list of hosts
 * a copy of Lolly may contact (lib/connector-policy.ts), which its builder or operator
 * sets. So each service is one of four things here:
 *
 *   connect   its form or Connect button can work;
 *   share     this phone app cannot sign in, but a saved export still reaches the service
 *             through the system Share menu;
 *   approval  its address is not approved here, so there is nothing to press;
 *   browser   the service goes through a route on the website that serves Lolly, which an
 *             installed app does not have.
 *
 * Pure: `readReachFacts` reads the environment once, and `serviceReach`
 * works from those facts alone.
 */
import { isTauriShell, isTauriMobileShell } from './instance-choice.ts';
import { BROWSER_SIGN_IN_KINDS, mobileSignInKinds } from './mobile-sign-in.ts';
import { approvedExtraOrigins } from './connector-policy.ts';
import { dropboxAvailable } from './dropbox-send.ts';

export type ServiceReach = 'connect' | 'share' | 'approval' | 'browser';

export interface ReachFacts {
  /** An installed app, on a computer or a phone. */
  app: boolean;
  phone: 'ios' | 'android' | null;
  /** On a phone: the services whose browser sign-in works in this build. */
  signIn: ReadonlySet<string>;
  /** Approved hosts beyond the fixed list. Null: not known, so nothing is ruled out. */
  origins: readonly string[] | null;
}

const BLUESKY = 'https://bsky.social';
const DISCORD = 'https://discord.com';
/** Services at an address the person types. */
const OWN_ADDRESS: ReadonlySet<string> = new Set(['s3', 'webdav', 'mastodon', 'bluesky']);

export function serviceReach(kind: string, facts: ReachFacts): ServiceReach {
  if (kind === 'penpot') return facts.app ? 'browser' : 'connect';
  if (facts.phone && BROWSER_SIGN_IN_KINDS.has(kind) && !facts.signIn.has(kind)) return 'share';
  const { origins } = facts;
  if (!origins) return 'connect';
  if (kind === 'discord') return origins.includes(DISCORD) ? 'connect' : 'approval';
  if (kind === 'bluesky' && origins.includes(BLUESKY)) return 'connect';
  if (OWN_ADDRESS.has(kind)) return origins.some((origin) => origin !== BLUESKY && origin !== DISCORD) ? 'connect' : 'approval';
  return 'connect';
}

export async function readReachFacts(): Promise<ReachFacts> {
  const phone = !isTauriMobileShell() ? null : /Android/.test(navigator.userAgent) ? 'android' : 'ios';
  // A phone app without a Dropbox key of its own can still take the person's key, so its
  // row keeps that form; Share is the short way there.
  const signIn = new Set(mobileSignInKinds().filter((kind) => kind !== 'dropbox' || dropboxAvailable()));
  return { app: isTauriShell(), phone, signIn, origins: await approvedExtraOrigins(isTauriShell()) };
}
