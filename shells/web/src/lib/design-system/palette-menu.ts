// SPDX-License-Identifier: MPL-2.0
/**
 * Every palette move without a drag: a menu on each swatch and on each group
 * heading (right-click, the menu key, or the heading's own button), and a
 * group's name edited in the heading. The menu is the app's shared tile menu
 * (lib/context-menu.ts) and each row is one undoable write through
 * palette-moves.ts, the same writes a drop makes.
 */
import { announce } from '../../a11y.ts';
import { t, tRaw } from '../../i18n.ts';
import { escape as esc } from '../../utils.ts';
import { menuItemHtml, wireTileContextMenu, type ContextMenuTarget } from '../context-menu.ts';
import { icon } from '../icons.ts';
import { addPaletteGroup, changePaletteGroup, groupName, paletteGroups } from './palette-groups.ts';
import { freshGroupName, moveSwatches, nudgeGroup, type MovableSwatch } from './palette-moves.ts';

export interface PaletteMenuContext {
  doc(): unknown;
  swatches(): readonly MovableSwatch[];
  selectedKeys(): string[];
  before(label: string): void;
  commit(): void;
  /** Open the swatch editor on a tile. */
  edit(tile: HTMLElement): void;
  /** Start or extend the selection with a tile. */
  select(tile: HTMLElement): void;
  /** True when the last press on the palette was a finger: a hold there lifts the card. */
  touch(): boolean;
}

const CARD = '.be-pal-card[data-reorder-row]';
const HEAD = '.be-pal-group[data-be-sortable] > .be-pal-group-head';

export function mountPaletteMenu(palette: HTMLElement | null, ctx: PaletteMenuContext): { destroy(): void } {
  if (!palette) return { destroy() {} };
  const groups = (): HTMLElement[] => [...palette.querySelectorAll<HTMLElement>('.be-pal-group')];
  const nameOf = (group: HTMLElement | null): string => group?.dataset.beGroup ?? '';
  const display = (): string[] => [...palette.querySelectorAll<HTMLElement>(CARD)].map(card => card.dataset.reorderRow ?? '');
  const sortable = (): string[] => groups().filter(g => g.hasAttribute('data-be-sortable')).map(nameOf);
  const groupFor = (name: string): HTMLElement | null => groups().find(g => nameOf(g) === name) ?? null;
  const cardFor = (key: string): HTMLElement | null => [...palette.querySelectorAll<HTMLElement>(CARD)].find(card => card.dataset.reorderRow === key) ?? null;
  const focusCard = (key: string): void => { cardFor(key)?.querySelector<HTMLElement>('[data-be-tile]')?.focus(); };

  /** The move rows: one for each heading the colours are not already under. */
  const moveRows = (keys: string[]): string => {
    const homes = new Set(keys.map(key => nameOf(cardFor(key)?.closest<HTMLElement>('.be-pal-group') ?? null)));
    const own = keys.some(key => cardFor(key)?.closest('.be-pal-group')?.hasAttribute('data-be-own'));
    return groups().filter(g => g.hasAttribute('data-be-drop') && !(homes.size === 1 && homes.has(nameOf(g))))
      .map(g => menuItemHtml(`move:${nameOf(g)}`, icon('move', { size: 16 }), tRaw('Move to {group}', { group: nameOf(g) }))).join('')
      + menuItemHtml('newgroup', icon('folder', { size: 16 }), t('New group'))
      + (own ? menuItemHtml('out', icon('unlink', { size: 16 }), t('Take out of the group')) : '');
  };

  const moveTo = (keys: string[], group: string | null): void => {
    if (!keys.length) return;
    const n = keys.length;
    ctx.before(n === 1 ? t('Move swatch') : tRaw('Move {n} swatches', { n }));
    moveSwatches(ctx.doc(), ctx.swatches(), { moved: keys, group, before: null, display: display(), headings: sortable() });
    ctx.commit();
    announce(`${group == null ? tRaw('{n} taken out of the group.', { n }) : tRaw('{n} moved to {group}.', { n, group })} ${t('Undo with Control Z.')}`);
    focusCard(keys[0]!);
  };

  const newGroup = (keys: string[]): void => {
    if (!keys.length) return;
    ctx.before(t('Create group'));
    const name = addPaletteGroup(ctx.doc(), freshGroupName([...paletteGroups(ctx.doc()), ...groups().map(nameOf)], t('Group')));
    if (name) moveSwatches(ctx.doc(), ctx.swatches(), { moved: keys, group: name, before: null, display: display(), headings: [name, ...sortable().filter(h => h !== name)] });
    ctx.commit();
    if (name) renameInPlace(name);
  };

  /** The heading becomes a field. Enter keeps the name, Escape leaves the old one. */
  function renameInPlace(name: string): void {
    const group = groupFor(name);
    const label = group?.querySelector<HTMLElement>('[data-be-group-name]');
    if (!group?.hasAttribute('data-be-own') || !label || group.querySelector('.be-pal-group-rename')) return;
    const input = document.createElement('input');
    input.className = 'field-input be-pal-group-rename';
    input.maxLength = 60;
    input.value = name;
    input.setAttribute('aria-label', t('Group name'));
    let done = false;
    const finish = (keep: boolean): void => {
      if (done) return;
      done = true;
      const next = groupName(input.value);
      if (!keep || !next || next === name) { input.replaceWith(label); return; }
      ctx.before(t('Rename group'));
      changePaletteGroup(ctx.doc(), name, next);
      ctx.commit();
      announce(tRaw('Group renamed {group}.', { group: next }));
      groupFor(next)?.querySelector<HTMLElement>('[data-be-group-menu]')?.focus();
    };
    // The field sits in a summary: a press or a space there must not fold the group.
    input.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
    input.addEventListener('pointerdown', e => e.stopPropagation());
    input.addEventListener('keyup', e => { if (e.key === ' ') e.preventDefault(); });
    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); group.querySelector<HTMLElement>('[data-be-group-menu]')?.focus(); }
    });
    input.addEventListener('blur', () => finish(true));
    label.replaceWith(input);
    input.focus(); input.select();
  }

  const groupRows = (name: string): string => {
    const own = groupFor(name)?.hasAttribute('data-be-own');
    const names = sortable(), at = names.indexOf(name);
    return (own ? menuItemHtml('rename', icon('pen', { size: 16 }), t('Rename')) : '')
      + (at > 0 ? menuItemHtml('up', icon('move', { size: 16 }), t('Move up')) : '')
      + (at >= 0 && at < names.length - 1 ? menuItemHtml('down', icon('move', { size: 16 }), t('Move down')) : '')
      + (own ? menuItemHtml('ungroup', icon('unlink', { size: 16 }), t('Ungroup')) : '');
  };

  const menu = wireTileContextMenu({
    host: palette,
    tileSelector: `${CARD}, ${HEAD}`,
    refOf(tile) {
      if (ctx.touch()) return null;
      return tile.matches(CARD) ? `sw:${tile.dataset.reorderRow ?? ''}` : `g:${nameOf(tile.closest<HTMLElement>('.be-pal-group'))}`;
    },
    isBulkTarget: ref => ref.startsWith('sw:') && ctx.selectedKeys().length > 1 && ctx.selectedKeys().includes(ref.slice(3)),
    singleHtml(target) {
      if (target.ref.startsWith('g:')) return groupRows(target.ref.slice(2));
      return menuItemHtml('edit', icon('pen', { size: 16 }), t('Edit colour'))
        + menuItemHtml('select', icon('check', { size: 16 }), t('Select'))
        + moveRows([target.ref.slice(3)]);
    },
    bulkHtml() {
      const keys = ctx.selectedKeys();
      return `<div class="folder-menu-head">${esc(tRaw('{n} selected', { n: keys.length }))}</div><div role="menu">${moveRows(keys)}</div>`;
    },
    onAction(act: string, target: ContextMenuTarget | null, kind) {
      if (kind === 'bulk' || target?.ref.startsWith('sw:')) {
        const keys = kind === 'bulk' ? ctx.selectedKeys() : [target!.ref.slice(3)];
        const tile = target?.tile?.querySelector<HTMLElement>('[data-be-tile]') ?? null;
        if (act === 'edit' && tile) ctx.edit(tile);
        else if (act === 'select' && tile) ctx.select(tile);
        else if (act.startsWith('move:')) moveTo(keys, act.slice(5));
        else if (act === 'out') moveTo(keys, null);
        else if (act === 'newgroup') newGroup(keys);
        return;
      }
      if (!target) return;
      const name = target.ref.slice(2);
      if (act === 'rename') renameInPlace(name);
      else if (act === 'up' || act === 'down') {
        ctx.before(t('Reorder groups'));
        nudgeGroup(ctx.doc(), sortable(), name, act === 'up' ? -1 : 1);
        ctx.commit();
        announce(tRaw('{group} moved.', { group: name }));
        groupFor(name)?.querySelector<HTMLElement>('[data-be-group-menu]')?.focus();
      } else if (act === 'ungroup') {
        ctx.before(t('Ungroup colours'));
        changePaletteGroup(ctx.doc(), name, null);
        ctx.commit();
      }
    },
  });

  const onClick = (e: MouseEvent): void => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-be-group-menu]');
    if (!button) return;
    // The button sits in a summary, so the press must not fold the group.
    e.preventDefault(); e.stopPropagation();
    const r = button.getBoundingClientRect();
    menu.openAt(r.left, r.bottom + 4, { ref: `g:${button.dataset.beGroupMenu ?? ''}`, tile: button.closest<HTMLElement>('.be-pal-group-head') }, button);
  };
  const onDouble = (e: MouseEvent): void => {
    const label = (e.target as HTMLElement).closest<HTMLElement>('[data-be-own] [data-be-group-name]');
    if (label) { e.preventDefault(); renameInPlace(label.dataset.beGroupName ?? ''); }
  };
  const onRename = (e: Event): void => { renameInPlace(nameOf(e.target as HTMLElement)); };
  palette.addEventListener('click', onClick);
  palette.addEventListener('dblclick', onDouble);
  palette.addEventListener('be-group-rename', onRename);
  return {
    destroy() {
      menu.destroy();
      palette.removeEventListener('click', onClick);
      palette.removeEventListener('dblclick', onDouble);
      palette.removeEventListener('be-group-rename', onRename);
    },
  };
}
