// SPDX-License-Identifier: MPL-2.0
/**
 * org/team-link - the `#/team/<sessionId>` route: a link that opens a team session.
 * `#/team/project/<projectId>` is handed on to org/team-project-link.ts.
 *
 * main.ts parses the route and hands it here (lazy-loaded, so a deployment with no
 * control plane loads this only when someone follows such a link). The route is a
 * preview before entry:
 *
 *  - a signed-in member: preview the saved work, then check access again and open with
 *    org/team-open.ts, which arms the team origin and REPLACES this address with the
 *    tool's, so Back does not return to the link and open it a second time;
 *  - a gated instance and no session: boot never gets here, because the sign-in gate
 *    renders first and carries this address in its `returnTo`, so signing in returns
 *    to the link;
 *  - an open instance and no session: a short card with a sign-in link that returns
 *    here;
 *  - no instance at all (the origin said so plainly, now or recently): a short card
 *    that says so;
 *  - no answer (a timeout, a network error, a 5xx such as a cold start): the
 *    unreachable sentence and a Try again action, never "no instance".
 *
 * A deleted (410) or unknown (404) session, or a refusal, says which in plain words.
 * A refusal (403) offers Ask for access and Use a different account, and opens the
 * session once an answer gives access; a lapsed sign-in (401) offers Sign in
 * (org/team-link-shared.ts). Every string reaches the page through textContent.
 *
 * A link to one comment thread adds `?thread=<threadId>` (`#/team/<sessionId>?thread=…`).
 * The id must pass the core `commentId` rule; any other value is ignored and the
 * session opens as usual. Every open hands the thread to org/team-open.ts, which holds
 * it for the session's comments panel for two minutes (lib/review-target.ts). An
 * answer that gives access opens the session again, so the thread is held afresh
 * however long the answer took. Sign-in links return to the whole address, so the
 * thread survives signing in.
 */
import '../styles/parts/team-projects.css';
import { commentId } from '@lolly-tools/core/canvas-review-v1';
import { getSessionSource, type TeamSessionData } from '../lib/session-source.ts';
import { currentAddress } from '../lib/url-state.ts';
import { tRaw } from '../i18n.ts';
import { setReviewTarget } from '../lib/review-target.ts';
import { getInstanceBase } from '../lib/instance.ts';
import { fetchTeamSession } from './session-source.ts';
import { piecePreview } from './team-arrival.ts';
import { orgSession } from './index.ts';
import { isRecentlyAbsent, probeInstance } from './probe.ts';
import { openTeamSession, teamOpenMessage } from './team-open.ts';
import { card, noAccessCard, planTeamLink, signInAgainCard, teamLinkSessionId, watchArrival } from './team-link-shared.ts';

// The id check, the plan and the card live in org/team-link-shared.ts, which the
// project route imports too. The two pure helpers are re-exported for this route's tests.
export { planTeamLink, teamLinkSessionId } from './team-link-shared.ts';

interface TeamLinkView extends HTMLElement { _cleanup?: () => void }

/**
 * The comment thread a team link names in its `thread` param, or '' when it names none
 * or the value is not a comment id (the core `commentId` rule). `hash` is the whole
 * address hash, `#/team/<sessionId>?thread=<threadId>`. Pure.
 */
export function teamLinkThread(hash: string | null | undefined): string {
  const raw = String(hash ?? '');
  const at = raw.indexOf('?');
  if (at < 0) return '';
  const id = new URLSearchParams(raw.slice(at + 1)).get('thread') ?? '';
  return commentId(id) ? id : '';
}

/** Mount the route. Resolves once the card is up; the open itself carries on after. */
export async function mountTeamLink(view: HTMLElement, rawSessionId: string): Promise<void> {
  if (rawSessionId.startsWith('task/')) {
    const { mountRequest } = await import('./task-arrival.ts');
    return mountRequest(view, rawSessionId.slice(5));
  }
  // `#/team/project/<projectId>` arrives here as the slug `project/<projectId>` (main.ts),
  // and opens the Team projects view on that project instead of a session.
  if (String(rawSessionId ?? '').startsWith('project/')) {
    const { mountTeamProjectLink } = await import('./team-project-link.ts');
    await mountTeamProjectLink(view, String(rawSessionId).slice('project/'.length));
    return;
  }
  const sessionId = teamLinkSessionId(rawSessionId);
  const heading = tRaw('Team session');
  document.title = `${heading} - Lolly`;
  let cancelled = false;
  const stop = watchArrival(view, () => { cancelled = true; }, () => window.location.reload());
  (view as TeamLinkView)._cleanup = () => { cancelled = true; stop(); };
  const linkHash = window.location.hash;
  const thread = teamLinkThread(linkHash);

  const base = getInstanceBase();
  const source = getSessionSource();
  const current = (): boolean => !cancelled && view.isConnected && window.location.hash === linkHash
    && getInstanceBase() === base && getSessionSource() === source && principal === orgSession();
  const principal = orgSession();
  if (principal?.kind === 'guest' && sessionId && principal.guest.sessionRef === sessionId && typeof principal.guest.toolId === 'string') {
    const toolId = principal.guest.toolId;
    const openGuest = async () => {
      card(view, heading, tRaw('Opening the team session…'));
      const opened = await import('./guest-team-link.ts')
        .then(m => m.openGuestTeamLink(sessionId, toolId, current)).catch(() => false);
      if (!opened && current()) card(view, heading, tRaw('Could not join the live session. Try again or ask the sender for a new invitation.'), {
        id: 'teamRetry', label: tRaw('Try again'), run: () => { void openGuest(); },
      });
    };
    const room = typeof principal.guest.sessionName === 'string' ? principal.guest.sessionName : sessionId;
    const info = document.createElement('div');
    const { peers, preview } = principal.guest;
    if (typeof preview === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(preview)) {
      const image = document.createElement('img');
      image.src = preview;
      image.alt = tRaw('Room preview');
      image.style.width = '100%';
      info.append(image);
    }
    const roster = document.createElement('p');
    roster.textContent = Array.isArray(peers) && peers.length && peers.every(p => typeof p === 'string')
      ? tRaw('Here now: {people}', { people: peers.join(', ') }) : tRaw('See who is here when you join.');
    info.append(roster, tRaw('Check sync before closing the room.'));
    card(view, room, tRaw('Join this room as a guest. Changes are live while connected.'),
      { label: tRaw('Join room'), id: 'joinRoom', run: () => { if (current()) void openGuest(); } }, info);
    const leave = document.createElement('a');
    leave.href = '#/p';
    leave.className = 'btn';
    leave.textContent = tRaw('Leave without joining');
    view.querySelector('.team-link > div')?.append(leave);
    return;
  }

  const hasSource = !!getSessionSource();
  let loginPath: string | null | undefined;
  let unreachable = false;
  if (sessionId && !hasSource) {
    // No member session. Ask whether there is an instance at all, and how to sign in
    // to it; the boot probe's negative cache answers without a request when it can.
    // Only a definite "none here" is called that: a probe with no answer (a cold
    // start, a slow phone network) is said to be unreachable, so a reload can open the link.
    if (!isRecentlyAbsent()) {
      const probe = await probeInstance().catch(() => ({ auth: null, absent: false }));
      loginPath = probe.auth ? probe.auth.loginPath : undefined;
      unreachable = !probe.auth && !probe.absent;
    }
    if (cancelled) return;
  }
  const plan = planTeamLink({
    sessionId,
    hasSource,
    loginPath,
    unreachable,
    returnTo: currentAddress(),
  });

  if (plan.kind === 'invalid') {
    card(view, heading, tRaw('This team link is incomplete. Ask whoever sent it for the full link.'), { label: tRaw('Go to Projects'), href: '#/p' });
    return;
  }
  if (plan.kind === 'unreachable') {
    card(view, heading, teamOpenMessage(0), { label: tRaw('Try again'), id: 'teamRetry', run: () => window.location.reload() });
    return;
  }
  if (plan.kind === 'no-instance') {
    card(view, heading, tRaw('This link opens a team session on an organisation’s Lolly instance. This app is not connected to one.'), { label: tRaw('Go to the gallery'), href: '#/' });
    return;
  }
  if (plan.kind === 'sign-in') {
    card(view, heading, tRaw('Sign in to this instance to open the team session.'), plan.href ? { label: tRaw('Sign in'), href: plan.href } : undefined);
    return;
  }

  const target = plan.sessionId;
  const open = (seen?: TeamSessionData): void => {
    if (!current()) return;
    card(view, heading, tRaw('Opening the team session…'));
    if (thread) setReviewTarget(target, thread);
    void fetchTeamSession(target).then(async result => {
      if (!current()) return;
      if (!result.ok) return result;
      const { data } = result;
      if (data.id && data.id !== target) return { ok: false, status: 404 };
      if (!seen || seen.projectId !== data.projectId || seen.rev !== data.rev || seen.updatedAt !== data.updatedAt
        || seen.myRole !== data.myRole || seen.toolId !== data.toolId) {
        piecePreview(view, target, data, !!thread, current, () => open(data));
        return;
      }
      return openTeamSession(target, { data, replace: true, stillWanted: current, beforeNavigate: () => view.replaceChildren() });
    }).then(got => {
      if (!got || got.ok || got.status === -2 || !current()) return;
      if (got.status === 403) {
        // The instance works out the session's project; an approval opens the
        // session from here.
        noAccessCard(view, {
          heading,
          message: teamOpenMessage(403),
          target: { sessionId: target },
          onApproved: () => { if (current()) open(); },
        });
        return;
      }
      if (got.status === 401) {
        signInAgainCard(view, heading);
        return;
      }
      card(view, heading, teamOpenMessage(got.status), got.status === 0 ? { label: tRaw('Try again'), id: 'teamRetry', run: () => open() } : { label: tRaw('Go to Projects'), href: '#/p' });
    });
  };
  open();
}
