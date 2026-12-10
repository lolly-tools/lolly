// SPDX-License-Identifier: MPL-2.0
import type { BrandSystemV1 } from '@lolly-tools/core/brand-system-v1';
import { BRAND_EXAMPLES, BRAND_RULE_KINDS, TOOL_TABLE_RULE_KIND, toolTableParameters, type BrandExample } from '../../../../../../engine/src/brand-rules.ts';
import { createTokenSet } from '../../../../../../engine/src/tokens.ts';
import { resolveTokenSelection } from '../../../../../../engine/src/token-selection.ts';
import { DESIGN_HOUSE_RULE_KINDS } from '../../../../../../engine/src/design-house-rules.ts';
import { markUseParameters, requiredLineParameters } from '../../../../../../engine/src/communication-rules.ts';
import { brandMembersOf, memberHeadingLabel } from '../../../../../../engine/src/brand-members.ts';

import { mountModal, type ModalHandle } from '../../../components/modal.ts';
import { t } from '../../../i18n.ts';
import { helpTip, wireHelpTips } from '../../../components/help-tip.ts';
import { icon } from '../../icons.ts';
import { escape as e } from '../../../utils.ts';
import { brandExample, EXAMPLE_LABELS, EXAMPLE_TEXT, type ExampleText } from '../brand-examples.ts';
import { usageRevision, usageSystem, withUsageSystem, usageDependencies, removeUsageRule } from '../usage-model.ts';
import { communicationKinds, kindLabels, ruleKinds, type KindsView } from '../communication-kinds.ts';
import { editUsageRule, RULE_LABELS } from '../usage-editor.ts';
import type { BrandExampleProof } from '../example-proof.ts';
import type { StudioState } from '../studio-state.ts';

import type { UsageHost } from '../usage-model.ts';

/**
 * Layer-level house rules (`DESIGN_HOUSE_RULE_KINDS`) are not checked by the examples
 * below: Design's export checks and `lolly check` evaluate them on a document. In the
 * web that is the export panel's "Before you export" card (`lib/creation-feedback.ts`,
 * run from `views/tool-actions/preflight.ts` when the panel opens), and browser agents
 * read the same report through `lolly_check_document`. Their kinds get a plain label
 * here, since a house rule may list no role to show instead.
 */
const houseRuleLabel = (kind: string): string => ({
  'text-weight': t('Text weight'),
  'text-align': t('Text alignment'),
  'text-case': t('Text case'),
  'color-pairing': t('Colour pairings'),
  'stroke-on-rounded': t('Borders on rounded shapes'),
  'dash-reserved': t('Dashed borders'),
  'logo-surface': t('Logo per surface'),
  'required-line': t('Required line'),
  'mark-use': t('A mark kept to some kinds'),
  [TOOL_TABLE_RULE_KIND]: t('Tool table'),
} as Record<string, string>)[kind] ?? kind;
const isHouseRule = (kind: string): boolean => (DESIGN_HOUSE_RULE_KINDS as readonly string[]).includes(kind);
const isToolTableRule = (kind: string): boolean => kind === TOOL_TABLE_RULE_KIND;

function toolTableRuleFacts(rule: BrandSystemV1['rules'][number]): string {
  const params = toolTableParameters(rule.parameters);
  if (!params) return '';
  return `<p>${e(t('Table: {table} ({count} rows)', { table: params.table, count: String(params.rows.length) }))}</p>`;
}

/**
 * What the Mode menu's empty value renders, by name. The empty value is no
 * theme at all, so the examples resolve the document's own effective choice
 * (engine/src/token-selection.ts): the stored activeThemeSelection, then
 * activeThemes, then each group's canonical option. Naming `themes[0]` instead
 * said "Light" over a Tokens Studio export that stores dark. Colourways are a
 * separate axis and stay out of the name; '' when the document has no theme
 * groups or its choices cannot be read, which the menu says as plain Default.
 */
export function defaultModeName(doc: unknown): string {
  try {
    const set = createTokenSet(doc);
    const themes = set.themes().filter(theme => theme.kind !== 'colourway');
    if (!themes.length) return '';
    const { choices } = resolveTokenSelection(doc);
    const groups = [...new Set(themes.map(theme => theme.group ?? ''))];
    const names = groups.map(group => {
      const id = choices[group];
      return themes.find(theme => (theme.group ?? '') === group && (theme.id ?? theme.name) === id)?.name ?? '';
    }).filter(Boolean);
    return names.join(' · ');
  } catch { return ''; }
}

/** A rule written for kinds of communication is checked only on a piece that states its kind. */
const isKindRule = (kind: string): boolean => kind === 'required-line' || kind === 'mark-use';

/** What a kind rule holds, in sentences, for its Rule details. Escaped here. */
function kindRuleFacts(rule: BrandSystemV1['rules'][number], view: KindsView): string {
  const line = rule.kind === 'required-line' ? requiredLineParameters(rule.parameters) : null;
  const mark = rule.kind === 'mark-use' ? markUseParameters(rule.parameters) : null;
  if (line) return `<p>${e(t('On: {kinds}', { kinds: kindLabels(line.communications, view).join(', ') }))}</p><p>${e(t('The line: “{text}”', { text: line.text }))}</p>${line.minSize ? `<p>${e(t('At least {pt} pt in print and {px} px on screen.', { pt: String(line.minSize.pt), px: String(line.minSize.px) }))}</p>` : ''}`;
  if (mark) return `<p>${e(t('Only on: {kinds}', { kinds: kindLabels(mark.only, view).join(', ') || t('no kind') }))}</p><ul>${mark.marks.map(id => `<li><code>${e(id)}</code></li>`).join('')}</ul>`;
  return '';
}

/**
 * Quoted source sentence and page locator displayed on a draft rule row (plan 386 M4).
 * Escaped here so the quote stays inert text.
 */
export function draftRuleQuoteHtml(rule: BrandSystemV1['rules'][number]): string {
  if (rule.review.state !== 'draft') return '';
  const quote = typeof rule.parameters?.quote === 'string' ? rule.parameters.quote.trim() : '';
  const source = rule.origin.kind === 'source'
    ? [rule.origin.reference, rule.origin.locator].filter(Boolean).join(' · ')
    : '';
  if (!quote && !source) return '';
  return `<div class="usage-rule-citation" data-rule-citation>${quote ? `<blockquote class="usage-rule-quote" data-rule-quote>“${e(quote)}”</blockquote>` : ''}${source ? `<p class="usage-hint usage-rule-source" data-rule-source>${e(source)}</p>` : ''}</div>`;
}

/**
 * The design system's kinds of communication, each with the rules written for that kind.
 * Nothing is drawn when the design system states no kinds, so a system without them
 * shows the room it always has.
 */
function kindsHtml(view: KindsView): string {
  if (view.state === 'absent' || (view.state === 'readable' && !view.kinds.length)) return '';
  const head = `<header class="usage-head usage-kinds-head"><div><h2>${t('Kinds of communication')}</h2></div></header>`;
  if (view.state === 'unreadable') return `${head}<p class="usage-message" data-usage-kinds-unreadable>${e(t('The kinds of communication in this design system could not be read.'))} ${e(view.problem)}</p>`;
  const rows = view.kinds.map(kind => {
    const rules = [
      ...kind.lines.map(line => `<li>${e(line.rule)}<span class="usage-hint">“${e(line.text)}”</span></li>`),
      ...kind.marks.map(rule => `<li>${e(rule)}</li>`),
    ];
    return `<article class="usage-rule usage-kind" data-usage-kind="${e(kind.id)}"><div class="usage-rule-icon" aria-hidden="true">${icon('document', { size: 20 })}</div><div class="usage-rule-copy"><h3>${e(kind.label)}</h3>${kind.description ? `<p>${e(kind.description)}</p>` : ''}${kind.issuer ? `<p class="usage-hint">${e(t('Issued by {name}', { name: kind.issuer }))}</p>` : ''}${!kind.made && kind.reason ? `<p class="usage-hint">${e(kind.reason)}</p>` : ''}${rules.length ? `<ul class="usage-kind-rules">${rules.join('')}</ul>` : ''}</div>${kind.made ? '' : `<div class="usage-rule-meta"><span class="usage-badge">${t('Not made in Lolly')}</span></div>`}</article>`;
  }).join('');
  const unlisted = view.unlisted.length ? `<p class="usage-hint usage-kinds-unlisted" data-usage-kinds-unlisted>${e(t('A rule is written for a kind this design system does not list: {ids}', { ids: view.unlisted.join(', ') }))}</p>` : '';
  return `${head}<section class="usage-rules usage-kinds" aria-label="${e(t('Kinds of communication'))}">${rows}</section>${unlisted}`;
}

const MEMBER_STATE_LABELS: Record<string, string> = {
  current: 'Current',
  planned: 'Planned',
  retired: 'Retired',
};

/**
 * The design system's declared members (plan 391 M5, D1), listed beside kinds of
 * communication. Uses the kind's plural heading when all members share one kind,
 * else "Members". Nothing is drawn when no members are declared.
 */
export function membersHtml(doc: unknown): string {
  const reading = brandMembersOf(doc);
  if (reading.state === 'absent' || (reading.state === 'readable' && !reading.members.length)) return '';
  if (reading.state === 'unreadable') {
    const head = `<header class="usage-head usage-members-head"><div><h2>${t('Members')}</h2></div></header>`;
    return `${head}<p class="usage-message" data-usage-members-unreadable>${e(t('The members record in this design system could not be read.'))} ${e(reading.problems[0]?.message ?? '')}</p>`;
  }
  const heading = memberHeadingLabel(reading.members);
  const head = `<header class="usage-head usage-members-head"><div><h2>${e(heading)}</h2></div></header>`;
  const rows = reading.members.map(member => {
    const stateLabel = MEMBER_STATE_LABELS[member.state] ?? member.state;
    const selectionText = member.selection && Object.keys(member.selection).length
      ? Object.entries(member.selection).map(([group, choice]) => `${group}: ${choice}`).join(' · ')
      : '';
    const marksList = member.marks && Object.keys(member.marks).length
      ? Object.entries(member.marks).map(([ground, assetId]) => `${ground}: ${assetId}`).join(' · ')
      : '';
    const metaBits = [
      member.kind ? member.kind : '',
      selectionText,
      member.state === 'retired' && member.replacedBy ? t('Replaced by {id}', { id: member.replacedBy }) : '',
    ].filter(Boolean);
    return `<article class="usage-rule usage-member" data-usage-member="${e(member.id)}"><div class="usage-rule-icon" aria-hidden="true">${icon('palette', { size: 20 })}</div><div class="usage-rule-copy"><h3>${e(member.label)}</h3>${member.line ? `<p>${e(member.line)}</p>` : ''}${metaBits.length ? `<p class="usage-hint">${e(metaBits.join(' · '))}</p>` : ''}${marksList ? `<p class="usage-hint"><code>${e(marksList)}</code></p>` : ''}</div><div class="usage-rule-meta"><span class="usage-badge" data-member-state="${e(member.state)}">${e(t(stateLabel))}</span></div></article>`;
  }).join('');
  return `${head}<section class="usage-rules usage-members" aria-label="${e(heading)}">${rows}</section>`;
}

export function mountUsageRoom(el: HTMLElement, opts: { host: UsageHost; readonly?: boolean; studio?: StudioState; changed?(): void }) {
  let doc: unknown, system: BrandSystemV1, mode = '', text: ExampleText = { ...EXAMPLE_TEXT };
  let modal: ModalHandle<void> | undefined, disposed = false, sequence = 0, abort: AbortController | undefined;
  let dependency = '', activeLabel = '', working = false;
  const failures = new Map<BrandExample, string>();
  const readDoc = () => opts.readonly ? opts.host.tokens.snapshot().then(snapshot => snapshot.document) : opts.host.tokens.raw();
  const results = new Map<BrandExample, BrandExampleProof>();
  const urls = new Set<string>();
  el.classList.add('usage-room');
  const clearResults = (): void => {
    abort?.abort(); abort = undefined; sequence++; working = false;
    const runButton = el.querySelector<HTMLButtonElement>('[data-run]'); if (runButton) runButton.disabled = false;
    for (const url of urls) URL.revokeObjectURL(url); urls.clear(); results.clear(); failures.clear();
  };
  const status = (message: string): void => { const node = el.querySelector<HTMLElement>('[data-usage-status]'); if (node) node.textContent = message; };
  const invalidate = (): void => { clearResults(); if (el.querySelector('[data-examples]')) { paintExamples(); status(t('Examples changed. Run the checks again.')); } };
  const paintExamples = (): void => {
    for (const url of urls) URL.revokeObjectURL(url); urls.clear();
    const container = el.querySelector<HTMLElement>('[data-examples]')!;
    const expanded = new Set([...container.querySelectorAll('article:has(details[open])')].map(card => (card as HTMLElement).dataset.example));
    container.innerHTML = BRAND_EXAMPLES.map(id => {
      const result = results.get(id), failure = failures.get(id);
      let url = '';
      if (result) { url = URL.createObjectURL(result.blob); urls.add(url); }
      const active = result?.rules.filter(rule => rule.state !== 'outside') ?? [];
      const passed = active.filter(rule => rule.state === 'pass').length;
      return `<article class="usage-example" data-example="${id}"><div class="usage-example-image">${url ? `<img src="${url}" alt="${e(t('{name} with your brand', { name: t(EXAMPLE_LABELS[id]) }))}">` : `<span aria-hidden="true">${icon(id === 'brand-chart' ? 'table' : 'document', { size: 32 })}</span><p>${t(failure ? 'Could not render' : 'Ready to render')}</p>`}</div><div class="usage-example-body"><div class="usage-example-title"><h3>${t(EXAMPLE_LABELS[id])}</h3>${result ? `<span class="usage-badge" data-state="${result.state}">${t(result.state === 'blocked' ? 'Needs changes' : result.state === 'draft' ? 'Partly unchecked' : 'Measured')}</span>` : ''}</div>
      <p class="usage-hint">${result ? active.length ? t('{passed} of {total} applicable rules met', { passed, total: active.length }) : t('No brand rules apply to this example.') : t(id === 'brand-chart' ? 'One data series, labels and brand colour.' : id === 'brand-slide-content' ? 'Longer text in a bounded slide layout.' : id === 'brand-poster' ? 'A headline, supporting text and fixed artwork.' : 'A large heading and an opening line.')}</p>
      ${failure ? `<p class="usage-message usage-message--error">${e(failure)}</p>` : ''}${result ? `<details class="usage-details"><summary>${t('See checks & sources')}</summary><ul>${result.checks.map(check => `<li><span class="usage-check-state" data-state="${check.state}">${t(check.state === 'pass' ? 'Measured' : check.state === 'fail' ? 'Issue' : 'Unchecked')}</span><strong>${e(t(check.label))}</strong><p>${e(t(check.detail))}</p></li>`).join('')}${active.map(rule => `<li><span class="usage-check-state" data-state="${rule.state}">${t(rule.state === 'pass' ? 'Met' : rule.state === 'fail' ? 'Issue' : 'Unchecked')}</span><strong>${e(system.rules.find(item => item.id === rule.id)?.label ?? rule.id)}</strong><p>${e(t(rule.reason))}</p></li>`).join('')}</ul><p class="usage-hint">${t('Font and layout facts come from the mounted source. The PNG is checked independently for its format and dimensions. This is not a brand approval.')}</p><p class="usage-hint">${t('Output identity')}: <code>${result.report.artifactSha256.slice(0, 16)}</code></p><button class="btn btn--sm" type="button" data-report="${id}">${t('Download check report')}</button></details><div class="usage-example-actions"><button class="btn btn--sm" type="button" data-image="${id}"${working || result.state === 'blocked' ? ' disabled' : ''}>${t(result.state === 'draft' ? 'Download draft PNG' : 'Download PNG')}</button>${id === 'brand-poster' ? `<button class="btn btn--sm" type="button" data-package${working || result.state !== 'checked' ? ' disabled' : ''}>${t('Make reusable poster')}</button>` : ''}</div>` : ''}</div></article>`;
    }).join('');
    for (const card of container.querySelectorAll<HTMLElement>('article')) if (expanded.has(card.dataset.example)) card.querySelector('details')?.setAttribute('open', '');
  };
  const paint = (): void => {
    // A mode is a look (light, dark); colourways (plans/319) are another axis and get their own control.
    const themes = createTokenSet(doc).themes().filter(theme => theme.kind !== 'colourway');
    const modeLabel = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);
    const defaultMode = defaultModeName(doc);
    const groupFor = (id: string): string => system.guide?.groups.find(group => group.ruleIds.includes(id))?.label ?? '';
    const kinds = communicationKinds(doc, system.rules);
    // What the room and its examples are for waits behind an (i) button beside each heading.
    const aboutTip = helpTip(t('Put your design system’s choices to work. See what people can change, what stays fixed and what Lolly can check.'));
    const proofTip = helpTip(t('Render four examples from this revision. Checks apply to these PNGs and their source facts only.'));
    wireHelpTips(el);
    el.innerHTML = `<header class="usage-head"><div class="usage-title help-tip-host"><h2>${t('Rules')}</h2>${aboutTip.button}${aboutTip.pop}</div>${opts.readonly ? `<span class="usage-badge">${t('Read-only')}</span>` : system.rules.length ? `<button class="btn btn--primary" type="button" data-add>${icon('plus', { size: 16 })} ${t('Add rule')}</button>` : ''}</header>
      <section class="usage-rules" aria-label="${e(t('Brand rules'))}">${system.rules.length ? system.rules.map(rule => {
        const supported = (BRAND_RULE_KINDS as readonly string[]).includes(rule.kind);
        const houseRule = !supported && isHouseRule(rule.kind);
        const toolTableRule = !supported && !houseRule && isToolTableRule(rule.kind);
        const editable = supported && Object.keys(rule.parameters).every(key => (rule.kind === 'text-length' ? ['slot', 'max'] : ['slot']).includes(key)) && rule.roleIds.length <= 1 && rule.scope?.tools?.length === 1 && rule.scope.outputs?.length === 1 && rule.scope.outputs[0] === 'png' && (!rule.scope.modes || rule.scope.modes.length <= 1);
        const names = rule.roleIds.map(id => system.roles.find(role => role.id === id)?.label ?? id);
        // A house rule is scoped to the Design tool by its id, which reads as the tool's name here.
        // A rule written for kinds says which kinds where another rule says which tool.
        const forKinds = isKindRule(rule.kind) ? kindLabels(ruleKinds(rule), kinds).join(', ') : '';
        const scope = forKinds || rule.scope?.tools?.map(id => id === 'design' ? t('Design') : EXAMPLE_LABELS[id as BrandExample] ?? id).join(', ') || t('Any tool');
        return `<article class="usage-rule"><div class="usage-rule-icon" aria-hidden="true">${icon(rule.kind === 'font-choices' ? 'font' : rule.kind === 'color-choices' ? 'palette' : 'document', { size: 20 })}</div><div class="usage-rule-copy">${groupFor(rule.id) ? `<p class="start-eyebrow">${e(groupFor(rule.id))}</p>` : ''}<h3>${e(rule.label)}</h3><p>${e(names.join(' · ') || (houseRule || toolTableRule ? houseRuleLabel(rule.kind) : t(RULE_LABELS[rule.kind] ?? rule.kind)))}</p><p class="usage-hint">${e(scope)} · ${e(rule.scope?.modes?.join(', ') || t('Every mode'))} · ${e(rule.scope?.outputs?.join(', ').toUpperCase() || t('Any format'))}</p>${draftRuleQuoteHtml(rule)}<details class="usage-details"><summary>${t('Rule details')}</summary><p>${e(rule.description ?? '')}</p><p>${e(t(supported ? rule.kind === 'color-choices' ? 'This role sets the poster heading colour, slide accent line or chart palette seed, according to the selected example. Other colours are outside this rule.' : rule.kind === 'font-choices' ? 'The text uses a font family from this role. Font files and glyph coverage are checked separately.' : rule.kind === 'fixed-artwork' ? 'This artwork is included in the example and has no editable input in the reusable poster.' : 'The text field must fit the saved length limit. Visual fit is checked separately.' : isKindRule(rule.kind) ? 'Lolly checks this rule on a piece that states its kind, in Design’s export checks and in lolly check. The examples below are not checked against this rule.' : houseRule ? 'Design checks this rule layer by layer in its export checks, and lolly check does the same for a saved document. The examples below are not checked against this rule.' : toolTableRule ? 'Tools read this approved table when laying out matching kinds. The examples below are not checked against this rule.' : 'This rule is retained as supplied. This build has no checker for it.'))}</p><ul>${rule.roleIds.flatMap(id => system.roles.find(role => role.id === id)?.resources ?? []).map(ref => `<li><code>${e(ref.type === 'token' ? ref.path : ref.id)}</code></li>`).join('')}</ul>${rule.kind === 'text-length' ? `<p>${t('Maximum')}: ${e(String(rule.parameters.max))} · ${e(String(rule.parameters.slot))}</p>` : ''}${isKindRule(rule.kind) ? kindRuleFacts(rule, kinds) : ''}${toolTableRule ? toolTableRuleFacts(rule) : ''}<p>${e(rule.origin.kind === 'manual' ? t('Recorded by {name}', { name: rule.origin.author }) : `${rule.origin.reference}${rule.origin.locator ? ` · ${rule.origin.locator}` : ''}`)}</p>${rule.review.state === 'approved' ? `<p>${e(t('Approved by {name}', { name: rule.review.authority }))}</p>` : ''}${!opts.readonly ? `<button class="btn btn--sm" type="button" data-remove="${e(rule.id)}">${t('Remove rule')}</button>` : ''}</details></div><div class="usage-rule-meta">${houseRule ? `<span class="usage-badge" data-checker="design">${t('Checked in Design')}</span>` : toolTableRule ? `<span class="usage-badge" data-checker="tool">${t('Read by tools')}</span>` : ''}<span class="usage-badge">${t(!supported && !houseRule && !toolTableRule ? 'Unchecked' : rule.review.state === 'draft' ? 'Draft rule' : rule.requirement === 'required' ? 'Required' : 'Advisory')}</span>${!opts.readonly && editable ? `<button class="btn btn--sm" type="button" data-edit="${e(rule.id)}">${t('Edit')}</button>` : ''}</div></article>`;
      }).join('') : `<div class="usage-empty">${icon('document', { size: 28 })}<h3>${t(opts.readonly ? 'No rules published yet' : 'Start with one useful rule')}</h3><p>${t(opts.readonly ? 'The examples below use this design system’s current tokens. Published rules will appear here when the source includes them.' : 'A named colour choice, a font, fixed artwork or a text limit. You choose the terminology and the example it applies to.')}</p>${!opts.readonly ? `<button class="btn btn--primary" type="button" data-add>${t('Add your first rule')}</button>` : ''}</div>`}</section>${kindsHtml(kinds)}${membersHtml(doc)}
      <section class="usage-proof"><header class="usage-head"><div class="usage-title help-tip-host"><h2>${t('Try your design system in use')}</h2>${proofTip.button}${proofTip.pop}</div><button type="button" class="btn" data-run>${t('Render & check examples')}</button></header>
      <div class="usage-proof-controls">${themes.length ? `<label>${t('Mode')}<select class="field-select" data-mode><option value="">${defaultMode ? e(t('{mode} (default)', { mode: modeLabel(defaultMode) })) : t('Default')}</option>${themes.map(theme => `<option value="${e(theme.name)}"${mode === theme.name ? ' selected' : ''}>${e(modeLabel(theme.name))}</option>`).join('')}</select></label>` : ''}<details class="usage-details"><summary>${t('Try your own text')}</summary><div class="usage-sample-fields"><label>${t('Heading')}<input class="field-input" data-text="heading" maxlength="1000" value="${e(text.heading)}"></label><label>${t('Supporting text')}<textarea class="field-input" data-text="body" maxlength="4000" rows="2">${e(text.body)}</textarea></label><label>${t('Content slide text')}<textarea class="field-input" data-text="dense" maxlength="10000" rows="5">${e(text.dense)}</textarea></label></div></details></div><p data-usage-status class="usage-message" role="status" aria-live="polite">${t('Examples are local. Nothing is published or approved by running a check.')}</p><div class="usage-examples" data-examples></div></section>`;
    paintExamples();
  };
  const refresh = async (): Promise<void> => {
    clearResults(); const current = sequence;
    try {
      const [nextDoc, active] = await Promise.all([readDoc(), opts.host.tokens.active()]);
      if (disposed || current !== sequence) return;
      doc = nextDoc; activeLabel = active?.label || t('Your brand'); system = usageSystem(doc, activeLabel); paint();
    } catch (error) { if (!disposed) el.textContent = error instanceof Error ? error.message : t('The usage guide could not be read. Open this room again to retry.'); }
  };
  const edit = async (id?: string): Promise<void> => {
    if (opts.readonly || modal) return;
    try {
      const revision = await usageRevision(opts.host);
      if (disposed) return;
      const currentSystem = usageSystem(revision.doc, system.label);
      modal = editUsageRule({ host: opts.host, doc: revision.doc, system: currentSystem, mode, rule: currentSystem.rules.find(rule => rule.id === id), closed() { modal = undefined; }, async save(next) {
        const candidate = await opts.host.brandAdoption.prepare(revision.snapshot, { doc: withUsageSystem(revision.doc, next) });
        await opts.studio?.load(); await opts.studio?.checkpoint(t('Before editing brand rules'));
        await opts.host.brandAdoption.commit(candidate, { recovery: false });
        await opts.studio?.load(); opts.changed?.(); await refresh();
      } });
    } catch (error) { status((error as Error).message); }
  };
  const remove = async (id: string): Promise<void> => {
    if (opts.readonly || modal) return;
    try {
      const revision = await usageRevision(opts.host);
      if (disposed) return;
      const currentSystem = usageSystem(revision.doc, system.label);
      const rule = currentSystem.rules.find(item => item.id === id); if (!rule) return;
      modal = mountModal(`<header><h2>${t('Remove rule?')}</h2><p>${e(rule.label)}</p><p>${t('A checkpoint keeps this revision available in Restore brand settings. The brand role and its resources stay available.')}</p></header><p role="status" class="usage-message"></p><footer><button class="btn" data-cancel>${t('Cancel')}</button><button class="btn btn--primary" data-confirm>${t('Remove rule')}</button></footer>`, { className: 'modal usage-rule-modal', ariaLabel: t('Remove rule'), onClose() { modal = undefined; } });
      const dialog = modal;
      dialog.el.addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
      dialog.el.querySelector('[data-cancel]')!.addEventListener('click', () => dialog.close());
      dialog.el.querySelector('[data-confirm]')!.addEventListener('click', async event => {
        const button = event.currentTarget as HTMLButtonElement; button.disabled = true;
        try {
          const candidate = await opts.host.brandAdoption.prepare(revision.snapshot, { doc: withUsageSystem(revision.doc, removeUsageRule(currentSystem, id)) });
          await opts.studio?.load(); await opts.studio?.checkpoint(t('Before removing a brand rule'));
          await opts.host.brandAdoption.commit(candidate, { recovery: false });
          await opts.studio?.load(); opts.changed?.(); dialog.close(); await refresh();
        } catch (error) { dialog.el.querySelector('[role="status"]')!.textContent = (error as Error).message; button.disabled = false; }
      });
    } catch (error) { status((error as Error).message); }
  };
  const run = async (): Promise<void> => {
    clearResults(); working = true; paintExamples();
    const controller = new AbortController(); abort = controller; const current = sequence;
    const runButton = el.querySelector<HTMLButtonElement>('[data-run]')!; runButton.disabled = true;
    try {
      const latest = await readDoc();
      if (JSON.stringify(latest) !== JSON.stringify(doc)) { await refresh(); status(t('The brand changed. Run the examples again.')); return; }
      dependency = await usageDependencies(opts.host, latest);
      const { renderBrandExample } = await import('../example-proof.ts');
      for (const id of BRAND_EXAMPLES) {
        status(t('Rendering {name}…', { name: t(EXAMPLE_LABELS[id]) }));
        try {
          const result = await renderBrandExample(opts.host, doc, system, mode, id, text, controller.signal);
          if (disposed || current !== sequence) return;
          results.set(id, result); paintExamples();
        } catch (error) {
          controller.signal.throwIfAborted();
          failures.set(id, (error as Error).message); paintExamples();
        }
      }
      if (dependency !== await usageDependencies(opts.host, await readDoc())) { invalidate(); return; }
      status(failures.size ? t('{count} of four examples rendered. Review the messages on the remaining examples, then try again.', { count: results.size }) : t('Checks complete for this revision. Open each example to inspect its coverage.'));
    } catch (error) { if (!controller.signal.aborted) status((error as Error).message); }
    finally { if (current === sequence) { abort = undefined; working = false; runButton.disabled = false; paintExamples(); } }
  };
  const download = async (id: BrandExample, reportOnly = false, makeTool = false): Promise<void> => {
    const previous = results.get(id); if (!previous) return;
    if (reportOnly) { await opts.host.export.download(new Blob([JSON.stringify(previous.report, null, 2)], { type: 'application/json' }), `${id}${previous.state === 'draft' ? '-DRAFT' : ''}-checks.json`); return; }
    const controller = new AbortController(); abort?.abort(); abort = controller;
    const current = ++sequence; working = true; paintExamples();
    status(t(makeTool ? 'Preparing the reusable poster and checking its packaged fonts…' : 'Rechecking this revision before download…'));
    try {
      const latest = await readDoc();
      if (JSON.stringify(latest) !== JSON.stringify(doc)) { await refresh(); status(t('The brand changed. Run the examples again.')); return; }
      const before = await usageDependencies(opts.host, latest);
      let include: ReadonlySet<string> | undefined;
      if (makeTool) {
        const [{ designToolRights }, { reviewUsageArtwork }] = await Promise.all([import('../../design-tool-compile.ts'), import('../usage-package.ts')]);
        const example = await brandExample(id, doc, system, mode, text);
        const held = await designToolRights(example.draft!, opts.host);
        controller.signal.throwIfAborted();
        const approved = await reviewUsageArtwork(held, controller.signal, handle => { modal = handle; });
        if (!approved) { status(t('Poster preparation cancelled.')); return; }
        include = approved;
      }
      const { renderBrandExample } = await import('../example-proof.ts');
      const result = await renderBrandExample(opts.host, doc, system, mode, id, text, controller.signal, makeTool, include);
      controller.signal.throwIfAborted(); if (disposed || current !== sequence) return;
      if (before !== await usageDependencies(opts.host, await readDoc())) { invalidate(); return; }
      dependency = before; results.set(id, result); paintExamples();
      if (result.state === 'blocked') { status(t('Resolve the reported issues before downloading this example.')); return; }
      if (makeTool && result.compiled) {
        const [{ preflightDesignTool }, { buildLollyFile, readLollyFile }] = await Promise.all([import('../../design-tool-preflight.ts'), import('../../lolly-pack.ts')]);
        await preflightDesignTool(result.compiled, opts.host, { signal: controller.signal, checkInputs: true });
        const compiled = result.compiled;
        const files = Object.fromEntries(Object.entries(compiled.files).map(([name, value]) => [name, typeof value === 'string' ? new TextEncoder().encode(value) : value]));
        files['brand-rules.json'] = new TextEncoder().encode(JSON.stringify({ system, mode, report: result.report }, null, 2));
        const packed = await buildLollyFile({ kind: 'tool', session: null, toolId: compiled.manifest.id, toolVersion: compiled.manifest.version, name: compiled.manifest.name, userAssets: [], toolCredits: JSON.parse(String(compiled.files['compilation.json'])).dependencies.map((item: { credit?: string }) => item.credit).filter(Boolean).join('\n\n'), tool: { id: compiled.manifest.id, version: compiled.manifest.version, trust: 'custom', files } });
        await readLollyFile(new Uint8Array(await packed.blob.arrayBuffer()));
        controller.signal.throwIfAborted();
        if (before !== await usageDependencies(opts.host, await readDoc())) { invalidate(); return; }
        await opts.host.export.download(packed.blob, packed.filename);
        status(t('Downloaded a reusable poster. Its fixed layout and approved input choices travel with the file.'));
      } else {
        await opts.host.export.download(result.blob, `${id}${result.state === 'draft' ? '-DRAFT' : ''}.png`);
        status(t(result.state === 'draft' ? 'Downloaded as a draft. Required facts remain unchecked.' : 'Downloaded this measured example. This does not approve the brand.'));
      }
    } catch (error) { if (!controller.signal.aborted) status((error as Error).message); }
    finally { if (current === sequence) { abort = undefined; working = false; paintExamples(); } }
  };
  el.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button'); if (!button || button.disabled) return;
    if (button.hasAttribute('data-add')) void edit();
    if (button.dataset.edit) void edit(button.dataset.edit);
    if (button.dataset.remove) void remove(button.dataset.remove);
    if (button.hasAttribute('data-run')) void run();
    if (button.dataset.report) void download(button.dataset.report as BrandExample, true);
    if (button.dataset.image) void download(button.dataset.image as BrandExample);
    if (button.hasAttribute('data-package')) void download('brand-poster', false, true);
  });
  el.addEventListener('input', event => {
    const target = event.target as HTMLInputElement;
    if (target.dataset.text) { text = { ...text, [target.dataset.text]: target.value }; invalidate(); }
  });
  el.addEventListener('change', event => { const target = event.target as HTMLSelectElement; if (target.hasAttribute('data-mode')) { mode = target.value; invalidate(); } });
  const onFocus = (): void => {
    if (!results.size) return;
    void readDoc().then(async latest => {
      const stamp = await usageDependencies(opts.host, latest);
      if (!disposed && stamp !== dependency) invalidate();
    }).catch(() => { if (!disposed) invalidate(); });
  };
  window.addEventListener('focus', onFocus);
  document.addEventListener('lolly:user-asset-deleted', invalidate);
  void refresh();
  return { refresh, modalOpen: () => !!modal, suspend: invalidate, teardown() { disposed = true; clearResults(); modal?.close(); window.removeEventListener('focus', onFocus); document.removeEventListener('lolly:user-asset-deleted', invalidate); } };
}
export type UsageRoom = ReturnType<typeof mountUsageRoom>;
