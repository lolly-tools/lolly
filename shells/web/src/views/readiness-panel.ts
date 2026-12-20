// SPDX-License-Identifier: MPL-2.0
/** Optional Design review. A preview owns one revision and never writes until confirmation. */
import { layoutPreview, readiness, type Remedy, type Rendition, type Target } from '../../../../engine/src/production/readiness.ts';
import { extractObjectText } from '../../../../engine/src/what-stays.ts';
import { exportRequestFromJob, verifyExport } from '../../../../engine/src/preflight-output.ts';
import { mountModal } from '../components/modal.ts';
import { escape as escapeHtml } from '../utils.ts';
import { t } from '../i18n.ts';
import { EXPORT_CHECK_MAX_BYTES } from './export-check.ts';
import { collectReadiness, enabled, layerAt, snapshot } from './readiness-facts.ts';
import type { ActionsCtx } from './tool-actions/context.ts';

import { CAPTION_GROUP_PREFIX, transcriptWordsOf, ttsWordsOf } from './timeline-captions.ts';

function audioText(meta: unknown) {
  const data = meta as { transcript?: unknown; tts?: unknown } | undefined;
  for (const [entry, words] of [[data?.transcript, transcriptWordsOf(meta)], [data?.tts, ttsWordsOf(meta)]] as const) {
    const value = typeof entry === 'string' ? entry : (entry as { text?: unknown })?.text;
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (words) return words.map(w => w.text).join(' ');
  }
  return '';
}

type ReadingBlock = { tag: 'h1' | 'h2' | 'p'; dir?: string; text: string };

function readingBlocks(input: Rendition): ReadingBlock[] {
  const seen = new Set<string>();
  const boxes = (input.boxes ?? []).filter(b => !b.hidden);
  const order = new Map(input.readingOrder?.map((id, index) => [id, index]));
  const blocks: ReadingBlock[] = [
    { tag: 'h1', text: t('Reading draft') },
    { tag: 'p', text: t('Author review needed. Check layer order, missing visuals and wording against the original.') },
  ];
  for (const b of boxes.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity))) {
    if (String(b.group).startsWith(CAPTION_GROUP_PREFIX)) continue;
    if (b.kind === 'image' && b.decorative === true) continue;
    if (b.kind === 'image') {
      const alt = [b.altText, b.alt].map(v => typeof v === 'string' ? v.trim() : '').find(Boolean);
      blocks.push({ tag: 'p', dir: 'auto', text: alt || t('[Author review needed] Describe image ') + b.id });
      continue;
    }
    if (b.kind !== 'text') continue;
    if (b.textStory && (input.textDocument || b.textDocument)) {
      if (seen.has(b.textStory)) continue;
      seen.add(b.textStory);
    }
    const dir = b.textDirection === 'rtl' || b.textDirection === 'ltr' ? b.textDirection : 'auto';
    const tag = ['title', 'heading'].includes(b.role ?? '') ? 'h2' : 'p';
    blocks.push({ tag, dir, text: extractObjectText(b, input.textDocument) });
  }
  const scripts = boxes.filter(b => b.kind === 'audio' && !enabled(b.mute))
    .map(b => audioText((b.image as { meta?: unknown })?.meta)).filter(Boolean);
  if (scripts.length || (input.target === 'story' && input.audio !== 'silent')) {
    blocks.push(
      { tag: 'h2', text: t('Speech and captions') },
      { tag: 'p', text: t('[Author review needed] Write out the audio in order. Include relevant sounds.') },
      { tag: 'p', text: t('[Start time] to [End time] [Speaker] [Words or sound]') },
    );
    for (const script of scripts) blocks.push({ tag: 'p', dir: 'auto', text: script });
  }
  return blocks;
}

export function readingCopy(input: Rendition) {
  const parts = readingBlocks(input).map(b =>
    '<' + b.tag + (b.dir ? ' dir="' + b.dir + '"' : '') + '>' + escapeHtml(b.text) + '</' + b.tag + '>');
  return '<article style="background:white;color:black;font-size:1.5rem;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;padding:1em">'
    + parts.join('') + '</article>';
}

function readingCopyArticle(input: Rendition) {
  const article = document.createElement('article');
  Object.assign(article.style, {
    background: 'white', color: 'black', fontSize: '1.5rem', lineHeight: '1.6',
    whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: '1em',
  });
  for (const b of readingBlocks(input)) {
    const el = document.createElement(b.tag);
    if (b.dir) el.dir = b.dir;
    el.textContent = b.text;
    article.append(el);
  }
  return article;
}

export function showLayer(root: HTMLElement, id: string) {
  const layer = layerAt(root, id);
  if (!layer) return false;
  const tab = layer.getAttribute('tabindex');
  layer.tabIndex = -1;
  const restore = () => {
    if (tab === null) layer.removeAttribute('tabindex');
    else layer.setAttribute('tabindex', tab);
  };
  layer.focus({ preventScroll: true });
  if (document.activeElement !== layer) { restore(); return false; }
  layer.addEventListener('blur', restore, { once: true });
  layer.scrollIntoView?.({ behavior: 'instant', block: 'center', inline: 'center' });
  return true;
}

interface ReadinessSessionState {
  disabled: Set<Remedy>;
  notes: Map<string, ReturnType<typeof readiness>['human']>;
  undo: { key: string; boxes: Rendition['boxes'] }[];
}
const sessions = new WeakMap<ActionsCtx, ReadinessSessionState>();

export function openReadiness(ta: ActionsCtx) {
  const { job } = snapshot(ta);
  const modal = mountModal(`<div style="padding:1rem;overflow:auto;max-height:80dvh;overflow-wrap:anywhere;min-width:0">
    <button type="button" class="btn" data-close>${escapeHtml(t('Close'))}</button>
    <label>${escapeHtml(t('Destination'))} <select>
      <option value="print">${escapeHtml(t('Print'))}</option><option value="story">${escapeHtml(t('Vertical story'))}</option>
      <option value="document">${escapeHtml(t('Document'))}</option></select></label>
    <p role="status" tabindex="-1"></p><div data-results></div></div>`,
    { className: 'modal', animateEntrance: false, ariaLabel: t('Production checks'), initialFocus: el => el.querySelector('select') });
  const root = modal.el;
  const select = root.querySelector('select')!;
  select.value = ta.formatRules.isAnimatedFmt(job.settings.format) ? 'story' : (job.settings.size?.width?.unit ?? 'px') !== 'px' ? 'print' : 'document';
  const status = root.querySelector('p')!;
  const body = root.querySelector<HTMLElement>('[data-results]')!;
  let session = sessions.get(ta);
  if (!session) {
    session = { disabled: new Set(), notes: new Map(), undo: [] };
    sessions.set(ta, session);
  }
  const { disabled, notes, undo } = session;
  const write = (boxes: Rendition['boxes']) => ta.runtime.setInput('boxes', boxes as Parameters<typeof ta.runtime.setInput>[1]);
  const save = (data: string, filename: string, type: string) => ta.host.export.download(new Blob([data], { type }), filename);
  root.querySelector('[data-close]')!.addEventListener('click', () => modal.close());
  const fail = () => { status.textContent = t('Check unavailable. Reopen production checks to try again.'); select.removeAttribute('aria-busy'); };
  function button(parent: HTMLElement, label: string, action: () => void | Promise<void>) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'btn';
    el.textContent = label;
    el.style.cssText = 'white-space:normal;max-width:100%;height:auto;min-height:2.5rem;margin-block:.25rem;margin-inline-end:.5rem';
    el.onclick = async () => {
      el.disabled = true;
      try { await action(); } catch { fail(); }
      finally { el.disabled = false; }
    };
    parent.append(el);
    return el;
  }
  async function refresh() {
    select.setAttribute('aria-busy', 'true');
    body.replaceChildren();
    status.textContent = t('Checking the current layout…');
    const { input, key, format } = await collectReadiness(ta, select.value as Target);
    if (!root.isConnected) return;
    if (select.value !== input.target) { await refresh(); return; }
    const current = () => {
      if (snapshot(ta).key !== key) throw new Error('Revision changed');
    };
    current();
    select.removeAttribute('aria-busy');
    input.disabled = [...disabled];
    const report = readiness(input);
    const identity = input.revision + input.target;
    report.human = notes.get(identity) ?? [];
    const categories = { 'policy-block': t('Policy block'), advice: t('Advice'), 'check-not-run': t('Not checked') };
    const counts = Object.entries(categories).map(([key, label]) =>
      label + ' ' + report.machine.filter(f => f.category === key).length);
    status.textContent = [format, report.target, ...counts, t('Layout only. Review meaning and order yourself.')].join(' · ');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = report.passed.length + ' ' + t('checks passed');
    details.append(summary, document.createTextNode(report.passed.join(', ')));
    body.append(details);
    if (report.target === 'story') {
      const guide = document.createElement('p');
      guide.textContent = t('Story guides reserve 15% above and below and 5% on each side. Check the full video in the player.');
      body.append(guide);
    }
    const last = undo.at(-1);
    if (last?.key === key) button(body, t('Undo change'), async () => {
      current();
      await write(last.boxes);
      undo.pop();
      await refresh();
    });
    const preview = document.createElement('section');
    function reveal(...nodes: Node[]) {
      preview.replaceChildren(...nodes);
      preview.tabIndex = -1;
      preview.focus();
    }
    for (const f of report.machine) {
      const row = document.createElement('p');
      row.dir = 'auto';
      row.textContent = [categories[f.category], f.objectName, f.rule, f.evidence].join(' · ');
      body.append(row);
      if (f.objectId && ta.canvasEl && layerAt(ta.canvasEl, f.objectId)) button(row, t('Show layer') + ' ' + f.objectName, () => {
        current();
        modal.close(undefined, { immediate: true });
        showLayer(ta.canvasEl!, f.objectId);
      });
      for (const remedy of f.remedies) {
        button(row, t('Preview change') + ' · ' + remedy, () => {
          current();
          const next = layoutPreview(input, f.objectId, remedy);
          if (!next) return;
          const box = next.find(b => b.id === f.objectId)!;
          const before = input.boxes!.find(b => b.id === f.objectId)!;
          const previous = remedy === 'rtl' ? (before.textDirection || t('Default direction'))
            : [before.fg || t('Default colour'), before.bg || t('Default background')].join(' / ');
          const heading = document.createElement('h3');
          heading.textContent = f.objectName;
          const change = document.createElement('p');
          change.textContent = previous + ' → ' + (remedy === 'rtl' ? t('Set right-to-left direction') : t('Set black text on white'));
          const sample = document.createElement('p');
          if (remedy === 'rtl') sample.dir = 'rtl';
          else { sample.style.color = 'black'; sample.style.background = 'white'; }
          sample.textContent = extractObjectText(box, input.textDocument);
          reveal(heading, change, sample);
          button(preview, t('Apply and recheck'), async () => {
            current();
            const boxes = structuredClone(input.boxes);
            await write(next);
            await ta.runtime.whenSettled();
            undo.push({ key: snapshot(ta).key, boxes });
            await refresh();
          });
        });
        button(row, t('Disable fix') + ' · ' + remedy, async () => { disabled.add(remedy); await refresh(); });
      }
    }
    for (const remedy of disabled) button(body, t('Enable fix') + ' · ' + remedy, async () => { disabled.delete(remedy); await refresh(); });
    button(body, t('Make accessible version'), () => {
      current();
      const copy = readingCopy(input);
      reveal(readingCopyArticle(input));
      button(preview, t('Save reading draft'), async () => {
        current();
        await save('<!doctype html><html lang="' + escapeHtml(document.documentElement.lang || 'en') + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Reading draft</title><body>' + copy + '</body></html>',
          'reading-draft.html', 'text/html');
      });
    });
    body.append(preview);
    const records = document.createElement('ul');
    function showReviews() {
      records.replaceChildren(...report.human.map(f => {
        const item = document.createElement('li');
        item.textContent = t('Author review') + ' · ' + f.evidence;
        return item;
      }));
    }
    body.append(records);
    showReviews();
    const reviewLabel = document.createElement('label');
    reviewLabel.style.display = 'block';
    reviewLabel.textContent = t('Author review for this revision');
    const note = document.createElement('textarea');
    note.setAttribute('aria-label', t('Author review note'));
    note.placeholder = t('Author review note');
    note.style.maxWidth = '100%';
    reviewLabel.append(note);
    body.append(reviewLabel);
    button(body, t('Record review'), () => {
      current();
      if (!note.value.trim()) { note.focus(); return; }
      report.human.push({ revision: report.revision, target: report.target, objectId: '', objectName: 'Output',
        source: 'human-review', category: 'advice', severity: 'info', rule: 'author', evidence: note.value, remedies: [] });
      notes.set(identity, report.human);
      showReviews();
      note.value = '';
      status.textContent = t('Review recorded for this revision. Save evidence before closing.');
    });
    const file = document.createElement('input');
    file.type = 'file';
    file.style.maxWidth = '100%';
    const label = document.createElement('label');
    label.style.display = 'block';
    label.append(t('Recheck an exported file against these settings'), file);
    body.append(label);
    let delivery: Awaited<ReturnType<typeof verifyExport>> | undefined;
    const checkedAt = new Date().toISOString();
    const evidenceButton = button(body, t('Save evidence'), saveEvidence);
    file.onchange = async () => {
      delivery = undefined;
      const blob = file.files?.[0];
      evidenceButton.disabled = Boolean(blob);
      if (!blob) { status.textContent = t('No file selected.'); return; }
      status.textContent = t('Checking the selected file…');
      try {
        current();
        if (blob.size > EXPORT_CHECK_MAX_BYTES) throw new Error('Size limit');
        const result = await verifyExport(exportRequestFromJob(snapshot(ta).job, { format }), new Uint8Array(await blob.arrayBuffer()));
        current();
        if (!file.isConnected || file.files?.[0] !== blob) return;
        delivery = result;
        const gaps = result.checks.filter(c => c.state === 'unchecked').map(c => c.property);
        status.textContent = [t('File settings only. Content needs review.'), ...result.findings.map(f => f.message),
          ...(gaps.length ? [t('Not checked') + ' · ' + gaps.join(', ')] : [])].join(' ');
      } catch {
        if (file.isConnected && file.files?.[0] === blob) status.textContent = t('File check did not run.');
      } finally {
        if (file.files?.[0] === blob) evidenceButton.disabled = false;
      }
    };
    async function saveEvidence() {
      current();
      const deliveryFindings = delivery?.findings.map(f => ({
        revision: delivery!.output.sha256, target: input.target, objectId: '', objectName: 'File',
        rule: f.id, source: 'machine', evidence: f.message, severity: f.severity,
        category: f.needs ? 'check-not-run' : f.severity === 'error' ? 'policy-block' : 'advice', remedies: [],
      }));
      await save(JSON.stringify({ profile: 'lolly/readiness-evidence-v1', ...report, format, checkedAt, deliveryFindings, delivery: delivery ?? 'check-not-run' }, null, 2),
        'readiness.json', 'application/json');
    }
  }
  select.onchange = () => {
    if (!select.hasAttribute('aria-busy')) void refresh().catch(fail);
  };
  void refresh().catch(fail);
}
