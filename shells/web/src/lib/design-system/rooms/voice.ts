// SPDX-License-Identifier: MPL-2.0
/**
 * The Writing room (plan 440): the words, names, sentence limit and examples of a design
 * system's voice. It is called Writing on screen because Voice, beside Sound, reads as a
 * narrator. A group with nothing in it is a label and an add control. Each change saves as
 * the field is left, after one checkpoint per visit.
 */
import { brandVoiceOf, VOICE_LIMITS, withBrandVoice, type BrandVoiceV1 } from '../../../../../../engine/src/brand-voice.ts';
import { t } from '../../../i18n.ts';
import { escape as e } from '../../../utils.ts';
import { closeButtonHtml } from '../../close-button.ts';
import { icon } from '../../icons.ts';
import { roomHead } from '../room-head.ts';
import type { StudioState } from '../studio-state.ts';
import { usageRevision, type UsageHost } from '../usage-model.ts';
import { draftOfVoice, limitOf, mergeVoice, newWordRow, voiceOfDraft, type VoiceDraft } from '../voice-draft.ts';

type Group = 'words' | 'names' | 'limit' | 'examples';
const FIRST_LIMIT = '25';

const group = (id: Group, label: string, body: string, add: string): string => `
  <div class="voice-group" role="group" aria-labelledby="voice-${id}">
    <h3 class="voice-label" id="voice-${id}">${label}</h3>
    <div class="voice-body voice-body--${id}">${body}${add ? `<button type="button" class="voice-quiet voice-add" data-voice-add="${id}" aria-label="${e(add)}">${icon('plus', { size: 14 })} ${t('Add')}</button>` : ''}</div>
  </div>`;
const remove = (id: Group, index: number, label: string): string =>
  closeButtonHtml({ size: 'sm', className: 'voice-remove', label, attrs: { 'data-voice-remove': id, 'data-index': index } });

function editHtml(draft: VoiceDraft, reasons: ReadonlySet<object>): string {
  const field = (id: string, index: number, value: string, label: string, max: number): string =>
    `<input class="field-input field-input--sm" data-voice="${id}" data-index="${index}" value="${e(value)}" placeholder="${e(label)}" aria-label="${e(label)}" maxlength="${max}" autocomplete="off">`;
  const words = draft.words.map((row, i) => {
    const why = !!row.reason || reasons.has(row);
    return `<div class="voice-row">
      ${field('avoid', i, row.avoid, t('Avoid'), 2000)}<span class="voice-arrow" aria-hidden="true">→</span>${field('use', i, row.use, t('Use'), VOICE_LIMITS.phrase)}
      ${why ? '' : `<button type="button" class="voice-quiet voice-why" data-voice-why="${i}" title="${e(t('Reason'))}" aria-label="${e(t('Reason'))}">${icon('textL', { size: 16 })}</button>`}
      ${remove('words', i, t('Remove'))}
      ${why ? `<div class="voice-reason">${field('reason', i, row.reason, t('Reason'), VOICE_LIMITS.reason)}</div>` : ''}
    </div>`;
  }).join('');
  const names = draft.names.map((name, i) => `<div class="voice-name">${field('name', i, name, t('Name'), VOICE_LIMITS.phrase)}${remove('names', i, t('Remove'))}</div>`).join('');
  const limit = draft.limit ? `<div class="voice-limit"><input class="field-input field-input--sm" type="number" inputmode="numeric" min="${VOICE_LIMITS.minSentence}" max="${VOICE_LIMITS.maxSentence}" data-voice="limit" value="${e(draft.limit)}" aria-labelledby="voice-limit"> <span>${t('words')}</span>${remove('limit', 0, t('Remove'))}</div>` : '';
  const examples = draft.examples.map((text, i) => `<div class="voice-example"><textarea class="field-input field-input--sm" rows="2" data-voice="example" data-index="${i}" aria-label="${e(t('Example'))}" maxlength="${VOICE_LIMITS.example}">${e(text)}</textarea>${remove('examples', i, t('Remove'))}</div>`).join('');
  return group('words', t('Words'), words, t('Add word'))
    + group('names', t('Names'), names, t('Add name'))
    + group('limit', t('Sentence limit'), limit, draft.limit ? '' : t('Add sentence limit'))
    + group('examples', t('Examples'), examples, draft.examples.length < VOICE_LIMITS.examples ? t('Add example') : '');
}

function readHtml(voice: BrandVoiceV1): string {
  const line = (words: string, use?: string, reason?: string): string =>
    `<p>${e(words)}${use ? ` <span class="voice-arrow">→</span> ${e(use)}` : ''}${reason ? ` <span class="voice-quiet">${e(reason)}</span>` : ''}</p>`;
  const words = [...(voice.terms ?? []).map((x) => line(x.instead.join(', '), x.use, x.reason)), ...(voice.avoid ?? []).map((x) => line(x.text, x.replace, x.reason))].join('');
  return [
    words && group('words', t('Words'), words, ''),
    voice.names?.length && group('names', t('Names'), `<p>${voice.names.map(e).join(', ')}</p>`, ''),
    voice.maxSentenceWords && group('limit', t('Sentence limit'), `<p>${voice.maxSentenceWords} ${t('words')}</p>`, ''),
    voice.examples?.length && group('examples', t('Examples'), voice.examples.map((x) => `<p>${e(x)}</p>`).join(''), ''),
  ].filter(Boolean).join('');
}

export function mountVoiceRoom(el: HTMLElement, opts: { host: UsageHost; readonly?: boolean; studio?: StudioState; changed?(): void }) {
  let draft: VoiceDraft = draftOfVoice(null);
  /** The record the draft was last level with, and the design system it belongs to. */
  let base: BrandVoiceV1 | null = null, system: string | undefined;
  /** False until a record was read, so a voice that could not be read is never written over. */
  let editable = false;
  let disposed = false, checkpointed = false, sequence = 0;
  let saving: Promise<void> = Promise.resolve();
  const reasons = new Set<object>();
  el.classList.add('voice-room');

  const status = (text: string): void => { const node = el.querySelector('[data-voice-status]'); if (node) node.textContent = text; };
  const render = (body: string): void => {
    el.innerHTML = `${roomHead({ title: t('Writing'), actions: opts.readonly ? '' : '<span class="voice-status" data-voice-status role="status"></span>' })}${body}`;
  };
  const paint = (focus?: string): void => {
    render(editHtml(draft, reasons));
    if (focus) el.querySelector<HTMLElement>(focus)?.focus();
  };

  async function refresh(): Promise<void> {
    const current = ++sequence;
    try {
      await saving;
      const revision = opts.readonly ? null : await usageRevision(opts.host);
      const doc = revision ? revision.doc : (await opts.host.tokens.snapshot()).document;
      if (disposed || current !== sequence) return;
      const reading = brandVoiceOf(doc);
      if (opts.readonly) {
        // Nothing stated, nothing shown.
        if (reading.voice) render(readHtml(reading.voice)); else el.replaceChildren();
        return;
      }
      // A save that failed leaves the words here, to be tried again.
      if (editable && system === revision!.snapshot.activeId && unsaved()) return;
      editable = reading.state !== 'unreadable';
      if (reading.state === 'unreadable') { render(`<p class="voice-quiet">${e(t('This voice could not be read, so it was left as it is.'))} ${e(reading.problems[0]?.message ?? '')}</p>`); return; }
      system = revision!.snapshot.activeId;
      draft = draftOfVoice(reading.voice);
      base = reading.voice;
      reasons.clear();
      paint();
    } catch (error) { if (!disposed && !opts.readonly) render(`<p class="voice-quiet">${e((error as Error).message)}</p>`); }
  }

  const unsaved = (): boolean => JSON.stringify(voiceOfDraft(draft)) !== JSON.stringify(base);

  /** Saves run one after another. Each takes the words as they are now and finishes after the room has closed. */
  function save(): void {
    if (opts.readonly || !opts.studio || !editable || disposed) return;
    const { studio } = opts, mine = voiceOfDraft(draft);
    saving = saving.then(async () => {
      if (JSON.stringify(mine) === JSON.stringify(base)) return;
      try {
        // A second go covers a save from another tab between the read and the write.
        try { await store(mine, studio); } catch { await store(mine, studio); }
        base = mine;
        if (disposed) return;
        opts.changed?.();
        status(t('Saved'));
      } catch (error) { if (!disposed) status((error as Error).message); }
    });
  }

  async function store(mine: BrandVoiceV1 | null, studio: StudioState): Promise<void> {
    const revision = await usageRevision(opts.host);
    if (revision.snapshot.activeId !== system) throw new Error(t('Another design system is in use now. Open Writing again.'));
    const stored = brandVoiceOf(revision.doc);
    if (stored.state === 'unreadable') throw new Error(t('This voice could not be read, so it was left as it is.'));
    const candidate = await opts.host.brandAdoption.prepare(revision.snapshot, { doc: withBrandVoice(revision.doc, mergeVoice(base, mine, stored.voice)) });
    await studio.load();
    if (!checkpointed) await studio.checkpoint(t('Before editing writing'));
    checkpointed = true;
    await opts.host.brandAdoption.commit(candidate, { recovery: false });
    system = revision.snapshot.record?.id;
    await studio.load();
  }

  const add = (id: Group): void => {
    if (id === 'words') { draft.words.push(newWordRow()); paint(`[data-voice="avoid"][data-index="${draft.words.length - 1}"]`); }
    if (id === 'names') { draft.names.push(''); paint(`[data-voice="name"][data-index="${draft.names.length - 1}"]`); }
    if (id === 'examples') { draft.examples.push(''); paint(`[data-voice="example"][data-index="${draft.examples.length - 1}"]`); }
    if (id === 'limit') { draft.limit = FIRST_LIMIT; paint('[data-voice="limit"]'); save(); }
  };

  el.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || opts.readonly) return;
    const { voiceAdd, voiceRemove, voiceWhy } = button.dataset;
    if (voiceAdd) add(voiceAdd as Group);
    if (voiceWhy !== undefined) {
      const row = draft.words[Number(voiceWhy)];
      if (row) { reasons.add(row); paint(`[data-voice="reason"][data-index="${voiceWhy}"]`); }
    }
    if (voiceRemove) {
      if (voiceRemove === 'limit') draft.limit = '';
      else draft[voiceRemove as Exclude<Group, 'limit'>].splice(Number(button.dataset.index), 1);
      paint(`[data-voice-add="${voiceRemove}"]`);
      save();
    }
  });
  el.addEventListener('input', (event) => {
    const field = event.target as HTMLInputElement, index = Number(field.dataset.index), row = draft.words[index];
    switch (field.dataset.voice) {
      case 'avoid': if (row) row.avoid = field.value; break;
      case 'use': if (row) row.use = field.value; break;
      case 'reason': if (row) row.reason = field.value; break;
      case 'name': draft.names[index] = field.value; break;
      case 'example': draft.examples[index] = field.value; break;
      case 'limit': draft.limit = field.value; break;
    }
  });
  el.addEventListener('change', (event) => {
    const field = event.target as HTMLInputElement;
    if (field.dataset.voice === 'limit') field.value = draft.limit = String(limitOf(field.value) ?? '');
    if (field.dataset.voice) save();
  });
  // Enter starts the next entry, so a list can be typed without leaving the keyboard.
  el.addEventListener('keydown', (event) => {
    const id = (event.target as HTMLElement).dataset?.voice;
    if (event.key !== 'Enter' || event.isComposing || !id || id === 'example' || id === 'limit') return;
    event.preventDefault();
    save();
    add(id === 'name' ? 'names' : 'words');
  });

  void refresh();
  return { refresh, suspend: save, settled: () => saving, teardown() { save(); disposed = true; } };
}
export type VoiceRoom = ReturnType<typeof mountVoiceRoom>;
