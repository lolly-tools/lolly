// SPDX-License-Identifier: MPL-2.0
/**
 * One Ask answer as markup: the card (a sentence, a picture, the steps, one button and the
 * rest behind Show more), then the assets, tools and places that match, then up to three
 * more guide sections. lib/ask/answer-card.ts lays the section out.
 */
import { currentLang, docsAppHref, t } from '../i18n.ts';
import { escape as esc, safeHref } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { GROUP_LABELS, type SearchGroupId, type SearchHit } from '../lib/search/registry.ts';
import { docsIconName } from '../lib/search/providers/docs.ts';
import { docsAppHrefFor, docsBase } from '../lib/search/docs-index.ts';
import { answerCard } from '../lib/ask/answer-card.ts';
import type { AskAnswer, AskPrimary } from '../lib/ask/answer.ts';

/** The most rows any list in an answer shows. */
const ROWS_MAX = 3;

/** `lang` and `dir` for text that is not in the app's language. */
function spokenIn(lang: string | undefined, dir: string | undefined): string {
  return lang && lang !== currentLang() ? ` lang="${esc(lang)}" dir="${dir === 'rtl' ? 'rtl' : 'ltr'}"` : '';
}

/** The words of an extract, in the guide's own styles. */
function extract(primary: AskPrimary, part: string, html: string): string {
  return html
    ? `<div class="ask-extract docs-content ${part}"${spokenIn(primary.lang, primary.dir)}>${html}</div>`
    : '';
}

/** The card. `id` ties Show more to the part it opens. A section that opens with a list or a
 *  table takes its heading as the first line, unless the question itself is the heading. */
function cardHtml(primary: AskPrimary, id: string, open: boolean, exact = false): string {
  const { citation, href, action } = primary;
  const card = primary.fromSnippet
    ? { lead: primary.html, warning: '', picture: '', steps: '', rest: '' }
    : answerCard(primary.html, primary.lang);
  const lead = card.lead || (exact ? '' : `<p><strong>${esc(citation.heading || citation.pageTitle)}</strong></p>`);
  const picture = card.picture || primary.picture || '';
  const where = citation.heading ? `${citation.pageTitle} › ${citation.heading}` : citation.pageTitle;
  const button = action && safeHref(action.href)
    // nosemgrep: lolly-href-escape-is-not-scheme-validation - safeHref()-gated above; an unsafe href drops the button
    ? `<a href="${esc(action.href)}" class="btn btn--primary ask-go" data-sfx="navigate">${esc(action.label)}</a>`
    : '';
  const guide = safeHref(href)
    // nosemgrep: lolly-href-escape-is-not-scheme-validation - safeHref()-gated above; an unsafe doc href drops the link
    ? `<a href="${esc(href)}" class="${button ? 'ask-guide' : 'btn ask-go'}" title="${esc(where)}">${t('Read the guide')}</a>`
    : '';
  const more = card.rest
    ? `<button type="button" class="ask-more" data-more aria-expanded="${open}" aria-controls="${id}">${open ? t('Show less') : t('Show more')}</button>`
    : '';
  return `<div class="ask-answer-body">
      <div class="ask-card${picture && (lead || card.warning || card.steps) ? ' has-picture' : ''}">
        ${extract(primary, 'ask-lead', lead + card.warning)}
        ${extract(primary, 'ask-picture', picture)}
        ${extract(primary, 'ask-steps', card.steps)}
      </div>
      <p class="ask-acts">${button}${guide}${more}</p>
      ${card.rest ? `<div class="ask-rest" id="${id}"${open ? '' : ' hidden'}>${extract(primary, 'ask-rest-text', card.rest)}</div>` : ''}
    </div>`;
}

interface Row { href: string; title: string; sub: string; icon: string; preview?: SearchHit['preview']; english?: boolean }

function rowsHtml(label: string, rows: readonly Row[]): string {
  if (!rows.length) return '';
  const items = rows.map((row) => {
    const visual = row.preview
      ? `<img class="ask-asset-thumb${row.preview.onDark ? ' on-dark' : ''}" loading="lazy" decoding="async" src="${esc(row.preview.src)}" alt="">`
      : row.icon;
    const said = row.english ? spokenIn('en', 'ltr') : '';
    // nosemgrep: lolly-href-escape-is-not-scheme-validation - every row passed safeHref() in answerHtml
    return `<li><a href="${esc(row.href)}" class="ask-hit" data-sfx="navigate">
        <span class="ask-hit-icon" aria-hidden="true">${visual}</span>
        <span class="ask-hit-text"${said}><span class="ask-hit-title">${esc(row.title)}</span>${row.sub ? `<span class="ask-hit-sub">${esc(row.sub)}</span>` : ''}</span>
      </a></li>`;
  }).join('');
  return `<div class="ask-hits">${label ? `<p class="ask-group-label">${esc(label)}</p>` : ''}<ul class="ask-hit-list">${items}</ul></div>`;
}

/**
 * The guide sections worth reading next, from the ranking and the docs search, once each.
 * `carded` is the section on the card. With no card, the best section gets the first row.
 */
function guideRows(answer: AskAnswer, carded: AskPrimary | null, ranked: boolean): Row[] {
  const page = carded?.citation.page ?? null;
  const top = carded ? null : answer.primary;
  // Every guide is English in a language with no docs of its own.
  const allEnglish = docsBase(currentLang()) === '/info';
  const rows: Row[] = top ? [{
    href: top.href, title: top.citation.heading || top.citation.pageTitle,
    sub: top.citation.heading ? top.citation.pageTitle : '', icon: icon('document'), english: top.lang === 'en',
  }] : [];
  rows.push(...(ranked ? answer.related : [])
    // The page the answer came from is one press away already.
    .filter((rec) => !(rec.p === page && rec.h === ''))
    .map((rec) => ({
      href: docsAppHrefFor(rec), title: rec.h || rec.t, sub: rec.h && rec.p !== page ? rec.t : '',
      icon: icon(docsIconName(rec.i)), english: allEnglish || !!rec.e,
    })));
  for (const hit of answer.toolHits.find((group) => group.group === 'docs')?.hits ?? []) {
    rows.push({ href: hit.href, title: hit.title, sub: hit.subtitle ?? '', icon: hit.icon, english: allEnglish || !!hit.english });
  }
  const seen = new Set([carded?.href]);
  return rows.filter((row) => safeHref(row.href) && !seen.has(row.href) && !!seen.add(row.href)).slice(0, ROWS_MAX);
}

/** The markup of one answer. No other answer in the panel may use the same `id`. `open`
 *  keeps Show more open. */
export function answerHtml(answer: AskAnswer, id: string, open: boolean): string {
  const { primary, intent } = answer;
  const action = primary?.action ?? null;
  const leading: string[] = [];
  const following: string[] = [];
  for (const group of answer.toolHits) {
    if (group.group === 'docs') continue; // one guide list, below
    const isTools = group.group === 'tools' || group.group === 'utilities';
    if (answer.exact && action?.tool && isTools) continue; // the button is the chosen tool
    const rows = group.hits
      // The card's button already goes there.
      .filter((hit) => safeHref(hit.href) && hit.href.split('?')[0] !== action?.href.split('?')[0])
      .slice(0, ROWS_MAX)
      .map((hit): Row => ({ href: hit.href, title: hit.title, sub: hit.subtitle ?? '', icon: hit.icon, preview: hit.preview }));
    const html = rowsHtml(t(GROUP_LABELS[group.group as SearchGroupId]), rows);
    if (!html) continue;
    const leads = !(answer.listed && action) && (intent === 'find' || (intent === 'make' && isTools));
    if (!leads) following.push(html);
    else if (group.group === 'catalog') leading.unshift(html);
    else leading.push(html);
  }

  // Someone who asked for a tool or an asset by name has it at the top, so the guide is
  // one row under it and not a second answer.
  const card = leading.length ? null : primary;
  const parts = [...leading, ...(card ? [cardHtml(card, id, open, answer.exact)] : []), ...following];
  if (parts.length) {
    parts.push(rowsHtml(t('More in the docs'), guideRows(answer, card, !!primary)));
  } else {
    // Nothing answers this: the closest guides, or the four places most questions end up.
    const guides = guideRows(answer, null, true);
    parts.push(`<p class="ask-empty">${t('No matches')}</p>`, rowsHtml('', guides.length > 1 ? guides : [
      { href: '#/', title: t('Create'), sub: '', icon: icon('tool') },
      { href: docsAppHref('create/exporting'), title: t('Export'), sub: '', icon: icon('download') },
      { href: '#/start', title: t('Design system'), sub: '', icon: icon('palette') },
      { href: docsAppHref('index'), title: t('Help'), sub: '', icon: icon('help') },
    ]));
  }
  return `<div class="ask-answer" role="group">${parts.join('')}</div>`;
}
