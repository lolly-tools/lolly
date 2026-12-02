// SPDX-License-Identifier: MPL-2.0
/** URL files use the local-file intake and leave the source address out of saved state. */
import { fetchImageUrlAsFile } from './add-via-url.ts';
import { openProgress } from '../components/open-progress.ts';

interface FileRoute { name: string; toolId?: string; params?: string }
export interface UrlFileOpening { source: string; target: string }
let active: AbortController | null = null;
let clearStaged: (() => void) | null = null;
export function cancelUrlFileOpening(): void { active?.abort(); active = null; clearStaged?.(); clearStaged = null; }

export function consumeUrlFileOpening(route: FileRoute, address: string, freshId: string): { opening: UrlFileOpening; address: string } | null {
  const params = new URLSearchParams(route.params ?? '');
  if (!params.has('open')) return null;
  const source = params.get('open') ?? '';
  const target = route.name === 'tool' ? route.toolId ?? '' : route.name === 'pdf' ? 'unpack' : route.name;
  const intakeKeys = ['open', 'export', 'copy', 'iframe', 'template', 'preset', 's', 'z', 'zx', 'designv', 'src', 'asset', 'check'];
  for (const key of intakeKeys) params.delete(key);
  if (route.name === 'tool') params.set('slot', `url-${freshId}`);
  route.params = params.toString();
  const url = new URL(address);
  if (url.hash.startsWith('#/')) url.hash = `${url.hash.split('?')[0]}${route.params ? `?${route.params}` : ''}`;
  else url.search = route.params;
  // A hash destination may have inherited the original query at boot.
  for (const key of intakeKeys) url.searchParams.delete(key);
  return { opening: { source, target }, address: url.href };
}

export async function fetchUrlFileOpening(opening: UrlFileOpening, view: HTMLElement): Promise<File> {
  cancelUrlFileOpening();
  const controller = new AbortController(); active = controller;
  const url = new URL(opening.source);
  if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === location.origin))) throw new Error('Use an HTTPS file address without a username or password.');
  let name = url.pathname.split('/').pop() ?? '';
  try { name = decodeURIComponent(name); } catch { /* Keep a literal malformed escape. */ }
  view.replaceChildren();
  const progress = openProgress({ name });
  progress.phase('fetch');
  void progress.stopped.then(() => controller.abort());
  const left = (): void => progress.left();
  controller.signal.addEventListener('abort', left, { once: true });
  try { return await fetchImageUrlAsFile(url.href, { anyType: true, signal: controller.signal }); }
  finally {
    if (active === controller) active = null;
    controller.signal.removeEventListener('abort', left);
    progress.close();
  }
}

export async function stageUrlFileOpening(opening: UrlFileOpening, file: File, isCurrent: () => boolean): Promise<void> {
  if (opening.target === 'verify') {
    const { setPendingVerify } = await import('./verify-handoff.ts');
    if (isCurrent()) clearStaged = setPendingVerify({ files: [file], sourceUrl: opening.source });
  } else if (opening.target === 'unpack' || opening.target === 'prepare') {
    const { setPendingUtility } = await import('./utility-handoff.ts');
    if (isCurrent()) clearStaged = setPendingUtility(opening.target, file);
  } else {
    const { stageUrlFile } = await import('./drop-router.ts');
    if (isCurrent()) clearStaged = stageUrlFile(opening.target, file);
  }
}
