// SPDX-License-Identifier: MPL-2.0
import { escape as esc } from '../../utils.ts';
import { t, tRaw } from '../../i18n.ts';
import { setSwatchGroup, type BrandSwatch } from '../brand-doc.ts';
import { icon } from '../icons.ts';
import { orderPalette } from './palette-order.ts';
import { swatchTile } from '../swatches.ts';
import { hdrSwatchAttr, hdrSwatchStyleVar, widePaintCss } from '../hdr-swatch.ts';
import { colorIdentity } from './ownership.ts';
import { roomHead } from './room-head.ts';
import { groupName, orderGroups, addPaletteGroup, paletteGroups } from './palette-groups.ts';

export interface PaletteViewOptions {
  order?: string[];
  roles: ReadonlyMap<string, string>;
  groups: string[];
  /** The stored order of the headings; one the list does not name follows the rest. */
  groupOrder?: string[];
  hidden: number;
  starterGroup: string | null;
  /** The design system's own colour roles, in the brand's order, as they look in this
   *  colourway and look. Their tokens are semantic, so no other group lists them. */
  roleTiles?: readonly RoleTile[];
}

export interface RoleTile { roleId: string; label: string; hex: string; mode: string }

/** A colour role's tile. It opens the role's value, because writing to the token behind
 *  it would cut the link every colourway reads. No checkbox and no handle: the table
 *  orders roles, and the palette's selection only ever holds colours. */
function roleTileCard(tile: RoleTile): string {
  const text = tRaw('{role}: {hex}. Choose a colour', { role: tile.label, hex: tile.hex || t('No colour here') });
  return `<div class="be-pal-card be-pal-card--role">
    <button type="button" class="be-swatch" data-be-role-tile="${esc(tile.roleId)}" data-be-role-mode="${esc(tile.mode)}" style="--sw:${esc(tile.hex || 'transparent')}" title="${esc(text)}" aria-label="${esc(text)}"><span class="be-swatch-chip" aria-hidden="true"></span></button>
    <span class="be-pal-name" dir="auto">${esc(tile.label)}</span><code class="be-pal-hex">${esc(tile.hex || 'transparent')}</code>
  </div>`;
}

/** Shared tile stays the edit target; the sibling checkbox makes selection discoverable. */
export function paletteCard(s: BrandSwatch, idx: number, roleGlyph?: string): string {
  const css = s.css ?? (s.isAlias ? undefined : s.raw);
  return `<div class="be-pal-card" data-reorder-row="${esc(s.key)}">
    ${swatchTile({ label: s.name, hex: s.hex, ...(css ? { css } : {}), locked: !!s.lock }, { idx, roleGlyph })}
    <label class="be-pal-check"><input type="checkbox" class="field-check" data-be-select="${idx}" aria-label="${esc(tRaw('Select {name}', { name: s.name }))}"><span aria-hidden="true"></span></label>
    <button type="button" class="be-pal-name" data-reorder-handle aria-pressed="false" aria-label="${esc(tRaw('Reorder {name}', { name: s.name }))}" title="${esc(t('Use the arrow keys to move within this group. Space drops. Escape cancels.'))}">${esc(s.name)}</button>
    <code class="be-pal-hex">${esc(s.hex || 'transparent')}</code>
  </div>`;
}

export function paletteHtml(swatches: BrandSwatch[], starter: Set<string>, opts: PaletteViewOptions): string {
  const material = swatches.filter(s => s.kind !== 'semantic');
  const isStarter = (s: BrandSwatch): boolean => starter.has(colorIdentity(s.key, s.raw)) && !opts.groups.includes(groupName(s.group));
  const chosen = material.filter(s => !isStarter(s));
  const inherited = material.filter(isStarter);
  const groups = new Map<string, BrandSwatch[]>(opts.groups.map(g => [g, []]));
  const rank = (s: BrandSwatch): number => s.kind === 'custom' ? 0 : s.kind === 'spectrum' ? 1 : 2;
  for (const s of [...chosen].sort((a, b) => rank(a) - rank(b))) {
    const name = groupName(s.group);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(s);
  }
  const ordered = (items: BrandSwatch[]): BrandSwatch[] => orderPalette(items, opts.order ?? []);
  const cards = (items: BrandSwatch[]): string => ordered(items).map(s => paletteCard(s, swatches.indexOf(s), opts.roles.get(s.key))).join('');
  const action = (attr: string, name: string, label: string): string => `<button type="button" class="be-pal-group-all" ${attr}="${esc(name)}">${esc(label)}</button>`;
  // A folded group is a folder tile: its first few colours and how many it holds.
  const folder = (items: BrandSwatch[]): string => `<span class="be-pal-folder" aria-hidden="true">${ordered(items).slice(0, 4).map(s => {
    const src = s.css ?? (s.isAlias ? null : s.raw);
    const wide = widePaintCss(src, s.hex);
    return `<i${hdrSwatchAttr(src)} style="background:${esc(s.hex || 'transparent')}${wide ? `;background:${esc(wide)}` : ''}${hdrSwatchStyleVar(src)}"></i>`;
  }).join('')}</span>`;
  const label = (name: string, shown: string, n: number): string => `<span class="be-pal-group-label"><span class="be-pal-group-name" data-be-group-name="${esc(name)}">${esc(shown)}</span><span class="be-pal-group-n">${n}</span></span>`;
  const body = orderGroups([...groups], ([name]) => name, opts.groupOrder ?? []).map(([name, items]) => `<details class="be-pal-group" data-be-group="${esc(name)}" data-be-drop data-be-sortable${opts.groups.includes(name) ? ' data-be-own' : ''} open>
    <summary class="be-pal-group-head">${folder(items)}${label(name, name, items.length)}
      <span class="be-pal-group-tools">${items.length ? action('data-be-pal-all', name, t('Select')) : ''}<button type="button" class="be-pal-tool" data-be-add="custom" data-be-add-group="${esc(name)}" aria-label="${esc(tRaw('Add swatch to {group}', { group: name }))}" title="${esc(tRaw('Add swatch to {group}', { group: name }))}">${icon('plus', { size: 16 })}</button><button type="button" class="be-pal-tool" data-be-group-menu="${esc(name)}" aria-haspopup="menu" aria-label="${esc(tRaw('More for {group}', { group: name }))}" title="${esc(tRaw('More for {group}', { group: name }))}">${icon('menu', { size: 16 })}</button></span>
    </summary>
    ${items.length ? `<div class="be-pal-grid">${cards(items)}</div>` : `<button type="button" class="be-pal-empty" data-be-add="custom" data-be-add-group="${esc(name)}">${t('Drop colours here or add one')}</button>`}
  </details>`).join('');
  const count = chosen.length ? tRaw(chosen.length === 1 ? '{n} colour' : '{n} colours', { n: chosen.length }) : inherited.length ? tRaw('{n} starter colours', { n: inherited.length }) : t('No colours yet');
  // A role whose colour is already a swatch here would show that colour twice, so only
  // a role holding a colour no swatch has gets a tile. The roles table lists every role.
  const held = new Set(material.map(s => s.hex.toLowerCase()));
  const tiles = (opts.roleTiles ?? []).filter(tile => !held.has(tile.hex.toLowerCase()));
  const roleTiles = tiles.length
    ? `<details class="be-pal-group" data-be-group="Colour roles" open>
        <summary class="be-pal-group-head"><span class="be-pal-folder" aria-hidden="true">${tiles.slice(0, 4).map(tile => `<i style="background:${esc(tile.hex || 'transparent')}"></i>`).join('')}</span>${label('Colour roles', t('Colour roles'), tiles.length)}</summary>
        <div class="be-pal-grid be-pal-grid--roles">${tiles.map(roleTileCard).join('')}</div>
      </details>` : '';
  // Once the system has colours the paste and image field waits behind this button.
  const paste = chosen.length ? `<button type="button" class="be-add" data-be-paste aria-expanded="false" aria-label="${esc(t('Paste colours or use an image'))}" title="${esc(t('Paste colours or use an image'))}">${icon('image')}</button>` : '';
  return `${roomHead({ title: t('Colours'), count, countClass: 'be-pal-count', className: 'be-pal-top', actions: `<button type="button" class="be-add" data-be-add="custom">${t('+ Add swatch')}</button>
      <button type="button" class="be-add" data-be-addgroup>${t('+ Add group')}</button>
      ${paste}` })}<div data-be-group-form></div><div class="be-pal-groups">${body}${roleTiles}
    ${/* The starter neutrals (plan 346 change 18). While nothing of the person's
          own exists they are the whole palette, so the group opens and shows
          them: folded, its count sat over an empty space and read as a group
          with no colours. A tile is only colour, name and hex until Select
          (change 8), so nine tiles are nine tiles, not 27 controls. Once there
          are colours of the person's own the group folds by default, and the
          room keeps whatever fold the person chose (ramps.ts repaintPalette). */''}
    ${inherited.length ? `<details class="be-pal-group be-pal-group--starter" data-be-group="Starter colours"${opts.starterGroup || !chosen.length ? ' open' : ''}>
      <summary class="be-pal-group-head">${folder(inherited)}${label('Starter colours', t('Starter colours'), inherited.length)}
        <span class="be-pal-group-tools">${action('data-be-pal-all', 'Starter colours', t('Select'))}<button type="button" class="be-pal-group-all" data-be-hide-starter>${t('Hide all')}</button></span>
      </summary><p class="be-pal-group-note">${t('These neutrals came with the starter, so the previews have something to show until colours are added above.')}</p><div class="be-pal-grid">${cards(inherited)}</div></details>` : ''}</div>
    ${opts.hidden ? `<button type="button" class="be-pal-restore" data-be-restore>${tRaw('Restore hidden colours ({n})', { n: opts.hidden })}</button>` : ''}`;
}

interface GroupControls {
  doc(): unknown;
  swatches(): BrandSwatch[];
  current(): BrandSwatch | undefined;
  before(label: string): void;
  commit(): void;
  close(): void;
  open(path: string[]): void;
}

/** Inline group creation and direct swatch moves share the same document surgery. */
export function mountPaletteGroupControls(palette: HTMLElement | null, editor: HTMLElement | null, ctx: GroupControls): { renderEditorGroup(swatch: BrandSwatch): void } {
  const focusAdd = (): void => { palette?.querySelector<HTMLElement>('[data-be-addgroup]')?.focus(); };
  const showForm = (movePath?: string[]): void => {
    const mount = palette?.querySelector<HTMLElement>('[data-be-group-form]');
    if (!mount) return;
    const form = document.createElement('form'); form.className = 'be-group-form';
    const input = document.createElement('input');
    input.className = 'field-input'; input.maxLength = 60;
    input.placeholder = t('Group name'); input.setAttribute('aria-label', t('Group name'));
    const save = document.createElement('button');
    save.type = 'submit'; save.className = 'be-btn'; save.textContent = t('Create group');
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'be-btn'; cancel.textContent = t('Cancel');
    const dismiss = (): void => { mount.replaceChildren(); focusAdd(); };
    cancel.addEventListener('click', dismiss);
    form.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); dismiss(); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!groupName(input.value)) { input.focus(); return; }
      ctx.before(t('Create group'));
      const name = addPaletteGroup(ctx.doc(), input.value);
      if (name && movePath) setSwatchGroup(ctx.doc(), movePath, name);
      ctx.commit(); focusAdd();
    });
    form.append(input, save, cancel); mount.replaceChildren(form); input.focus(); input.select();
  };
  palette?.addEventListener('click', e => {
    if (!(e.target as HTMLElement).closest<HTMLElement>('[data-be-addgroup]')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    showForm();
  });
  editor?.querySelector('[data-be-editor-group]')?.addEventListener('change', e => {
    const cur = ctx.current(); if (!cur) return;
    const value = (e.target as HTMLSelectElement).value;
    if (!value) { ctx.close(); showForm(cur.path); return; }
    ctx.before(t('Move swatch'));
    addPaletteGroup(ctx.doc(), value); setSwatchGroup(ctx.doc(), cur.path, value);
    ctx.close(); ctx.commit(); ctx.open(cur.path);
  });
  return {
    renderEditorGroup(swatch) {
      const select = editor?.querySelector<HTMLSelectElement>('[data-be-editor-group]'); if (!select) return;
      const current = groupName(swatch.group);
      const names = [...new Set([current, ...paletteGroups(ctx.doc()), ...ctx.swatches().filter(s => s.kind !== 'semantic').map(s => groupName(s.group))])];
      select.replaceChildren(...names.map(name => new Option(name, name, false, name === current)), new Option(t('+ New group…'), ''));
    },
  };
}
