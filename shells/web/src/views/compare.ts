// SPDX-License-Identifier: MPL-2.0
import { platHeaderHtml, wirePlatHeader } from '../lib/plat-page.ts';
import type { HostV1, ComparisonSource } from '@lolly-tools/core/host-v1';
import { backHomeHtml, mountBackPill } from '../components/back-pill.ts';
import { mountHomeFab } from '../components/home-fab.ts';
import { langFabHtml, attachLangMenu } from '../components/lang-menu.ts';
import { mountThemeFab } from '../components/theme-toggle.ts';
import { mountProfileFab } from '../components/profile-menu.ts';
import { helpTip, wireHelpTips, unwireHelpTips } from '../components/help-tip.ts';
import { segHtml, syncSeg, wireSeg } from '../lib/seg.ts';
import { mountComparison } from '../components/compare-panel.ts';
import { mountVisualComparison } from '../components/compare-visual-panel.ts';
import { comparisonVisualSource } from '../lib/compare-visual-sources.ts';
import { compareElement as el, compareButton as button } from '../components/compare-elements.ts';
import { comparisonFileSource, comparisonTextSource, comparisonRequest, YAML_COMPARISON_NOTE, type ContentComparisonMode } from '../lib/compare-sources.ts';
import { t } from '../i18n.ts';

type CompareMode = ContentComparisonMode | 'visual';
const MODES: readonly CompareMode[] = ['text', 'json', 'yaml', 'table', 'document', 'visual'];

const MODE_LABELS: Record<CompareMode, string> = {
  text: 'Text',
  json: 'JSON',
  yaml: 'YAML',
  table: 'Table',
  document: 'Document',
  visual: 'Visual',
};

function modeNoteFor(mode: CompareMode): string {
  if (mode === 'yaml') return t(YAML_COMPARISON_NOTE);
  if (mode === 'table') return t('The first row supplies column labels. Paste CSV or TSV, or choose files. XLSX uses cached values and matches sheets by unique name.');
  if (mode === 'document') return t('Choose DOCX, PPTX or PDF files. Compare extracted text by reading position, retained slide IDs or exact text anchors. DOCX blocks do not represent pages; PDF scans need OCR, which is not run here.');
  return '';
}

function detectModeForFile(file: File, current: CompareMode): CompareMode | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.json')) return 'json';
  if (name.endsWith('.yaml') || name.endsWith('.yml')) return 'yaml';
  if (/\.(csv|tsv|xlsx)$/.test(name)) return 'table';
  if (/\.(docx|pptx)$/.test(name)) return 'document';
  if (name.endsWith('.pdf')) return current === 'visual' ? 'visual' : 'document';
  if (/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/.test(name) || file.type.startsWith('image/')) return 'visual';
  return null;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function mountCompare(view: HTMLElement & { _cleanup?: () => void }, host: HostV1, params = ''): void {
  document.title = `${t('Compare')} - Lolly`;
  view.innerHTML = `${backHomeHtml()}<div class="gallery-topright">${langFabHtml()}</div>`;
  mountBackPill(view);
  mountHomeFab(view);
  const topRight = view.querySelector<HTMLElement>('.gallery-topright');
  if (topRight) { attachLangMenu(topRight, host); mountThemeFab(topRight, host); mountProfileFab(topRight, host); }
  const page = el('section', undefined, 'compare-page');
  page.insertAdjacentHTML('beforeend', platHeaderHtml(t('Compare'), t('Compare text, JSON, YAML, tables, documents, images or PDFs on this device. Your sources stay unchanged.')));
  wirePlatHeader(page);

  const initialMode = new URLSearchParams(params).get('mode') as CompareMode | null;
  let currentMode: CompareMode = initialMode && MODES.includes(initialMode) ? initialMode : 'text';

  const modeRow = el('div', undefined, 'compare-mode-row');
  modeRow.innerHTML = segHtml(
    'compare-mode',
    MODES.map(id => ({ id, label: t(MODE_LABELS[id]) })),
    currentMode,
    t('Comparison mode'),
  );
  const tipSlot = el('span', undefined, 'compare-mode-tip help-tip-host');
  modeRow.append(tipSlot);
  page.append(modeRow);
  wireHelpTips(page);

  const sources = el('div', undefined, 'compare-sources');
  const inputs: Array<{ text: HTMLTextAreaElement; picker: HTMLInputElement; file: File | undefined; label: HTMLElement; clear: HTMLButtonElement }> = [];
  for (const side of [t('Before'), t('After')]) {
    const box = el('div', undefined, 'compare-source');
    const head = el('div', undefined, 'compare-source-head');
    const heading = el('h2', side);
    const clear = button('Clear');
    clear.classList.add('compare-source-clear');
    clear.hidden = true;
    head.append(heading, clear);

    const text = el('textarea', undefined, 'field-input');
    text.setAttribute('aria-label', `${side} ${t('text')}`);
    text.placeholder = t('Paste text here, or choose or drop a file.');
    text.maxLength = 2 * 1024 * 1024;
    const picker = el('input');
    picker.type = 'file';
    picker.setAttribute('aria-label', `${side} ${t('file')}`);
    picker.hidden = true;

    const actions = el('div', undefined, 'compare-source-actions');
    const chooseFile = button('Choose file');
    chooseFile.addEventListener('click', () => picker.click());
    const label = el('p', t('No file selected.'), 'compare-source-meta');
    actions.append(chooseFile, label);

    const input = { text, picker, file: undefined as File | undefined, label, clear };
    inputs.push(input);
    const syncClear = (): void => { clear.hidden = !input.file && !text.value; };
    const choose = (file: File | undefined, fromDrop = false): void => {
      input.file = file;
      label.textContent = file ? `${file.name} (${formatSize(file.size)})` : t('No file selected.');
      if (file) {
        text.value = '';
        if (fromDrop) {
          const detected = detectModeForFile(file, currentMode);
          if (detected && detected !== currentMode) {
            currentMode = detected;
            syncSeg(modeRow, currentMode);
            showMode();
          }
        }
      }
      syncClear();
      invalidate();
    };
    clear.addEventListener('click', () => {
      picker.value = '';
      text.value = '';
      choose(undefined);
    });
    picker.addEventListener('change', () => choose(picker.files?.[0], false));
    text.addEventListener('input', () => {
      input.file = undefined;
      picker.value = '';
      label.textContent = text.value ? t('Pasted text') : t('No file selected.');
      syncClear();
      invalidate();
    });
    box.addEventListener('dragover', event => {
      if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
        box.classList.add('is-dragover');
      }
    });
    box.addEventListener('dragleave', event => {
      if (!box.contains(event.relatedTarget as Node | null)) box.classList.remove('is-dragover');
    });
    box.addEventListener('drop', event => {
      box.classList.remove('is-dragover');
      const file = event.dataTransfer?.files[0];
      if (file) {
        event.preventDefault();
        event.stopPropagation();
        choose(file, true);
      }
    });
    box.append(head, text, picker, actions);
    sources.append(box);
  }

  const runRow = el('div', undefined, 'compare-run-row');
  const run = button('Compare', true);
  const cancelLoad = button('Cancel loading');
  const status = el('p', undefined, 'compare-status');
  status.setAttribute('role', 'status');
  cancelLoad.hidden = true;
  runRow.append(run, cancelLoad, status);
  const results = el('div');
  page.append(sources, runRow, results);
  view.append(page);

  let dispose: (() => void) | undefined, pending: AbortController | undefined, generation = 0;
  const invalidate = (): void => {
    generation++;
    pending?.abort();
    dispose?.();
    dispose = undefined;
    status.textContent = '';
    cancelLoad.hidden = true;
    run.disabled = !host.compare;
  };
  const showMode = (): void => {
    for (const input of inputs) input.text.hidden = currentMode === 'visual' || currentMode === 'document';
    const noteText = modeNoteFor(currentMode);
    if (noteText) {
      const tip = helpTip(noteText);
      tipSlot.innerHTML = `${tip.button}${tip.pop}`;
    } else {
      tipSlot.replaceChildren();
    }
  };
  showMode();
  wireSeg(modeRow, {
    onChange(val) {
      if (!MODES.includes(val as CompareMode)) return;
      currentMode = val as CompareMode;
      invalidate();
      showMode();
    },
  });
  cancelLoad.addEventListener('click', () => { invalidate(); status.textContent = t('Comparison cancelled.'); });
  run.disabled = !host.compare;
  if (!host.compare) status.textContent = t('Comparison is unavailable in this host.');
  run.addEventListener('click', async () => {
    if (!host.compare) return;
    invalidate();
    const token = generation;
    const controller = new AbortController();
    pending = controller;
    run.disabled = true;
    cancelLoad.hidden = false;
    status.textContent = t('Loading sources locally…');
    try {
      if (currentMode === 'visual') {
        if (!host.compare.visual) throw new Error(t('Visual comparison is unavailable in this host.'));
        if (inputs.some(input => !input.file)) throw new Error(t('Choose an image or PDF for each side.'));
        const pair = await Promise.all(inputs.map(input => comparisonVisualSource(input.file!, host, controller.signal)));
        if (token !== generation) return;
        status.textContent = '';
        dispose = mountVisualComparison(results, host.compare, { version: 1, before: pair[0]!, after: pair[1]! });
        return;
      }
      const selectedMode = currentMode as ContentComparisonMode;
      if (selectedMode === 'document' && inputs.some(input => !input.file)) throw new Error(t('Choose a DOCX, PPTX or PDF document for each side.'));
      const pair: ComparisonSource[] = await Promise.all(inputs.map((input, i) => input.file
        ? comparisonFileSource(input.file, selectedMode, controller.signal)
        : comparisonTextSource(input.text.value, { id: `text-${i}`, kind: 'text', label: i ? t('After text') : t('Before text') }, selectedMode === 'document' ? 'text' : selectedMode)));
      if (token !== generation) return;
      status.textContent = '';
      dispose = mountComparison(results, host.compare, comparisonRequest(pair[0]!, pair[1]!, selectedMode));
    } catch (error) {
      if (token === generation) status.textContent = error instanceof Error ? error.message : t('Choose two compatible sources.');
      controller.abort();
    } finally {
      if (token === generation) { run.disabled = false; cancelLoad.hidden = true; }
    }
  });
  view._cleanup = () => {
    unwireHelpTips(page);
    invalidate();
    inputs.forEach(input => { input.file = undefined; input.text.value = ''; });
  };
}
