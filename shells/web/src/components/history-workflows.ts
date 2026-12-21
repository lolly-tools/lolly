// SPDX-License-Identifier: MPL-2.0
import type { RevisionEntry, RevisionHistoryAPI, RevisionQuery } from '../bridge/revision-history.ts';
import type { ComparisonSource } from '@lolly-tools/core/host-v1';
import { mountHistoryComparison } from './history-comparison.ts';
import { icon, type IconName } from '../lib/icons.ts';
import { t, tRaw } from '../i18n.ts';

const button = (label: string, extra = 'btn--ghost btn--sm'): HTMLButtonElement => {
  const el = document.createElement('button'); el.type = 'button'; el.className = `btn ${extra}`.trim(); el.textContent = t(label); return el;
};

function iconNode(name: IconName): Element | null {
  const markup = icon(name);
  const parser = document.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!markup || !parser) return null;
  const parsed = new parser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.localName === 'parsererror' || parsed.getElementsByTagName('parsererror').length) return null;
  return document.importNode(parsed, true);
}

/** Lazy History-only controls. Compare decodes at most the selected pair. */
export function mountHistoryWorkflows(
  history: RevisionHistoryAPI,
  changed: () => void,
  error: (message: string) => void,
  onNamed?: () => void,
  current?: (entry: RevisionEntry) => Promise<ComparisonSource | null>,
  currentPreview?: (entry: RevisionEntry) => Promise<string | null>
) {
  const el = document.createElement('div'); el.className = 'revision-history-workflows';
  const filters = document.createElement('details'); filters.className = 'revision-history-filter';
  const summary = document.createElement('summary'); summary.className = 'revision-history-filter-summary';
  const filterIcon = iconNode('search');
  const filterLabel = document.createElement('span'); filterLabel.textContent = t('Find a version');
  const filterChevron = document.createElement('span'); filterChevron.className = 'revision-history-chevron'; filterChevron.setAttribute('aria-hidden', 'true');
  const chevGlyph = iconNode('chevronDown');
  if (chevGlyph) filterChevron.append(chevGlyph);
  summary.append(...(filterIcon ? [filterIcon] : []), filterLabel, filterChevron);
  filters.append(summary);
  const filterBody = document.createElement('div'); filterBody.className = 'revision-history-filter-body';
  const search = document.createElement('input'); search.type = 'search'; search.className = 'field-input'; search.placeholder = t('Search names and milestones'); search.setAttribute('aria-label', t('Search history')); search.maxLength = 200;
  const tool = document.createElement('select'); tool.className = 'field-select'; tool.setAttribute('aria-label', t('Filter by tool')); tool.add(new Option(t('All tools'), ''));
  const knownTools = new Set<string>();
  const addTool = (id: string, name = id): void => { if (!knownTools.has(id)) { knownTools.add(id); tool.add(new Option(name, id)); } };
  const catalog = (window as typeof window & { __toolIndex?: { tools?: Array<{ id: string; name: string }> } }).__toolIndex;
  for (const entry of catalog?.tools ?? []) addTool(entry.id, entry.name);
  const dates = document.createElement('div'); dates.className = 'revision-history-dates';
  const dateField = (label: string): HTMLInputElement => {
    const wrap = document.createElement('label'); wrap.textContent = t(label);
    const input = document.createElement('input'); input.type = 'date'; input.className = 'field-input'; input.setAttribute('aria-label', t(label)); wrap.append(input); dates.append(wrap); return input;
  };
  const from = dateField('From date'), to = dateField('To date');
  const namedLabel = document.createElement('label'); namedLabel.className = 'revision-history-filter-check';
  const named = document.createElement('input'); named.type = 'checkbox'; named.className = 'field-check'; namedLabel.append(named, document.createTextNode(t('Named milestones only')));
  const reset = button('Clear filters');
  filterBody.append(search, tool, dates, namedLabel, reset);
  filters.append(filterBody);
  const compare = document.createElement('section'); compare.className = 'revision-history-compare'; compare.hidden = true; compare.setAttribute('aria-label', t('Version comparison'));
  el.append(filters, compare);
  let timer: ReturnType<typeof setTimeout> | undefined, closed = false, generation = 0;
  let comparisonJob: AbortController | undefined, disposeComparison: (() => void) | undefined;
  const selected = new Map<string, RevisionEntry>();
  const controls = new Set<HTMLInputElement>();
  const query = (): RevisionQuery => ({ search: search.value.trim() || undefined, toolId: tool.value || undefined, milestones: named.checked || undefined,
    from: from.value ? new Date(`${from.value}T00:00:00`).toISOString() : undefined,
    to: to.value ? new Date(`${to.value}T23:59:59.999`).toISOString() : undefined });
  const notify = (): void => { clearTimeout(timer); timer = setTimeout(() => { if (!closed) changed(); }, 250); };
  search.addEventListener('input', notify);
  for (const input of [tool, from, to, named]) input.addEventListener('change', notify);
  reset.addEventListener('click', () => { clearTimeout(timer); search.value = tool.value = from.value = to.value = ''; named.checked = false; changed(); });

  const showComparison = async (useCurrent = false): Promise<void> => {
    comparisonJob?.abort(); disposeComparison?.(); disposeComparison = undefined;
    const controller = new AbortController(); comparisonJob = controller;
    const request = ++generation;
    compare.hidden = !selected.size; compare.replaceChildren();
    if (!selected.size) return;
    const pair = [...selected.values()].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
    const head = document.createElement('div'); head.className = 'revision-history-compare-head';
    const info = document.createElement('p'); info.className = 'revision-history-compare-prompt'; info.setAttribute('role', 'status');
    const clear = button('Clear comparison');
    clear.addEventListener('click', () => { selected.clear(); for (const input of controls) input.checked = false; void showComparison(); });
    head.append(info, clear);
    compare.append(head);
    if (selected.size < 2 && !useCurrent) {
      const chosen = pair[0]!;
      const chosenTitle = chosen.milestone?.trim() || chosen.label.trim() || t('Selected version');
      info.textContent = tRaw('Comparing "{name}"', { name: chosenTitle });
      const actionRow = document.createElement('div'); actionRow.className = 'revision-history-compare-actions';
      if (current) {
        const now = button('Compare with current', 'btn--primary btn--sm');
        now.addEventListener('click', () => { void showComparison(true); });
        actionRow.append(now);
      }
      const hint = document.createElement('p'); hint.className = 'revision-history-compare-hint';
      hint.textContent = current ? t('or pick another version below') : t('Pick another version below to compare.');
      actionRow.append(hint);
      compare.append(actionRow);
      return;
    }
    info.textContent = t('Comparing versions…');
    const body = document.createElement('div'); compare.append(body);
    try {
      const after = useCurrent ? await current?.(pair[0]!) : pair[1];
      if (!after) throw new Error(t('The current creation is unavailable.'));
      if (closed || request !== generation) return;
      disposeComparison = await mountHistoryComparison(
        body,
        history,
        pair[0]!,
        after,
        controller.signal,
        useCurrent && currentPreview ? { currentPreview: () => currentPreview(pair[0]!) } : undefined
      );
      if (closed || request !== generation) { disposeComparison(); return; }
      info.textContent = '';
    } catch (failure) { if (!closed && request === generation) info.textContent = failure instanceof Error ? failure.message : t('Could not compare these versions.'); }
  };

  return { el, query, addTool,
    active: () => !!(search.value.trim() || tool.value || from.value || to.value || named.checked),
    pageChanged() { controls.clear(); },
    actions(entry: RevisionEntry): HTMLElement {
      addTool(entry.toolId);
      const actions = document.createElement('div'); actions.className = 'revision-history-actions';
      const nameLabel = t(entry.milestone ? 'Rename milestone' : 'Name version');
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'btn btn--ghost btn--sm revision-history-action-btn';
      name.setAttribute('aria-label', nameLabel);
      name.setAttribute('data-tip', nameLabel);
      const tagGlyph = iconNode('tag');
      const nameSr = document.createElement('span'); nameSr.className = 'revision-history-sr'; nameSr.textContent = nameLabel;
      if (tagGlyph) name.append(tagGlyph, nameSr); else name.textContent = nameLabel;

      const compareLabel = t('Compare');
      const checkLabel = document.createElement('label');
      checkLabel.className = 'revision-history-action-toggle';
      checkLabel.setAttribute('data-tip', compareLabel);
      const check = document.createElement('input');
      check.type = 'checkbox'; check.className = 'revision-history-toggle-input';
      check.setAttribute('aria-label', compareLabel);
      check.checked = selected.has(entry.id);
      const compareGlyph = iconNode('panelLeft');
      const compareSr = document.createElement('span'); compareSr.className = 'revision-history-sr'; compareSr.textContent = compareLabel;
      checkLabel.append(check, ...(compareGlyph ? [compareGlyph] : []), compareSr);
      controls.add(check);
      check.addEventListener('change', () => {
        if (check.checked && [...selected.values()].some(other => other.documentId !== entry.documentId)) { check.checked = false; error(t('Choose versions of the same creation to compare.')); return; }
        if (check.checked && selected.size === 2) { check.checked = false; error(t('Clear the comparison or deselect a version before choosing another.')); return; }
        if (check.checked) selected.set(entry.id, entry); else selected.delete(entry.id);
        void showComparison();
      });
      name.addEventListener('click', () => {
        name.hidden = true;
        const form = document.createElement('form'), input = document.createElement('input');
        input.className = 'field-input'; input.maxLength = 120; input.required = true; input.value = entry.milestone ?? ''; input.placeholder = t('Milestone name'); input.setAttribute('aria-label', t('Milestone name'));
        const save = button('Keep milestone', 'btn--primary btn--sm'); save.type = 'submit'; const cancel = button('Cancel');
        cancel.addEventListener('click', () => { form.remove(); name.hidden = false; name.focus(); });
        form.append(input, save, cancel); actions.append(form); input.focus();
        form.addEventListener('submit', async event => {
          event.preventDefault(); save.disabled = true;
          try { await history.name(entry.id, input.value); if (!closed) { changed(); onNamed?.(); } }
          catch (failure) { error(failure instanceof Error ? failure.message : t('Could not name this version.')); save.disabled = false; }
        });
      });
      actions.append(checkLabel, name); return actions;
    },
    dispose() { comparisonJob?.abort(); disposeComparison?.(); closed = true; generation++; clearTimeout(timer); selected.clear(); controls.clear(); compare.replaceChildren(); },
  };
}
