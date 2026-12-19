// SPDX-License-Identifier: MPL-2.0
import { tRaw } from '../i18n.ts';
import { getHostRef } from '../lib/host-ref.ts';
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { getSessionSource, type TeamSessionData, type TeamSessionRef } from '../lib/session-source.ts';
import { canJoinCollab } from './collab-config.ts';
import { card, signedInLine, teamLinkSessionId } from './team-link-shared.ts';
import { teamSessionLabel } from './team-open.ts';
import { teamThumb } from './team-thumb.ts';

function line(text: string) {
  const p = document.createElement('p');
  p.textContent = text;
  return p;
}

function link(text: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.className = 'btn';
  a.textContent = text;
  return a;
}

export function recentWork(view: HTMLElement, project: string, rows: TeamSessionRef[]) {
  const list = document.createElement('nav');
  list.style.cssText = 'display:grid;gap:.5rem;margin-block:1rem';
  const recent = rows.filter(row => teamLinkSessionId(row.id))
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, 6);
  for (const row of recent) list.append(link(row.label || row.toolId, '#/team/' + encodeURIComponent(row.id)));
  card(view, project, tRaw('Choose a recent piece to open.'), undefined, list);
}

export function projectLink(projectId: string) {
  return '#/p?team=' + encodeURIComponent(projectId);
}

async function presence(project: string, id: string, into: HTMLElement) {
  try {
    const response = await instanceFetch(instancePath('/api/v1/projects/' + encodeURIComponent(project) + '/presence'), { cache: 'no-store' });
    if (!response.ok) return;
    const body = await response.json() as { sessions: { sessionId: string; peers: { name?: string }[] }[] };
    const names = body.sessions.find(s => s.sessionId === id)?.peers.map(p => p.name || tRaw('Guest')) ?? [];
    into.textContent = names.length ? tRaw('Here now: {people}', { people: names.join(', ') }) : tRaw('No one else is here yet.');
  } catch { /* The live roster is available after joining. */ }
}

/** Approval is distinct from the latest save. Only show an approved reference
 * supplied by the session read, never infer approval from a role or timestamp. */
export function piecePreview(view: HTMLElement, id: string, data: TeamSessionData, review: boolean, current: () => boolean, open: () => void) {
  const source = getSessionSource();
  const project = data.projectId;
  const extra = document.createElement('div');
  const heading = teamSessionLabel(data) || data.toolId;
  const projectName = line(project || source?.label || '');
  const context = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = tRaw('Team context');
  context.append(summary, line(signedInLine()), line(tRaw('Revision {number}', { number: String(data.rev ?? data.updatedAt ?? '?') })));
  extra.append(projectName);
  if (source && project) void source.listProjects().then(rows => {
    if (current()) projectName.textContent = rows.find(row => row.id === project)?.name ?? project;
  }).catch(() => {});
  const ref = data.assignment?.approvedArtwork;
  const preview = line(tRaw('Saved preview unavailable.'));
  extra.append(preview);
  const paint = (src: string, alt: string) => {
    if (!current()) return;
    const image = document.createElement('img');
    image.src = src;
    image.alt = alt;
    image.style.cssText = 'display:block;width:100%;max-height:32vh;object-fit:contain';
    preview.replaceChildren(image, alt);
  };
  const host = getHostRef();
  if (ref) paint(ref, tRaw('Latest approved reference'));
  else if (host && source?.scope) {
    preview.textContent = tRaw('Loading saved preview…');
    void teamThumb(host, data, id, source.scope, current).catch(() => undefined).then(src => {
      if (src) paint(src, tRaw('Saved preview'));
      else preview.textContent = tRaw('Saved preview unavailable.');
    });
  }
  const live = canJoinCollab();
  if (live) {
    const roster = line(tRaw('Check who is here after joining.'));
    extra.append(roster, line(tRaw('Edits are shared when connected live. Check sync before leaving the document.')));
    if (project) void presence(project, id, roster);
  }
  extra.append(context);
  const writable = source?.write && source.write.projectOptions().canEdit !== false && ['editor', 'manager', 'owner'].includes(data.myRole ?? '');
  const action = review ? tRaw('Open thread') : !writable ? tRaw('Open document')
    : data.assignment?.piece === 'slide' ? tRaw('Edit slide') : tRaw('Edit document');
  const purpose = review ? tRaw('Read the conversation on this piece.') : data.assignment?.purpose || tRaw('Open this shared piece in its team project.');
  card(view, heading, purpose, { id: 'openPiece', label: action, run: open }, extra);
  view.querySelector('.team-link > div')?.append(link(tRaw('Back to project'), project ? projectLink(project) : '#/p'));
}
