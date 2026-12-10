// SPDX-License-Identifier: MPL-2.0
/**
 * The one head every room of the design system editor opens with: the room's
 * title, an optional count beside the title, an optional (i) tip, and the
 * room's actions at the end of the same row.
 *
 * `title`, `count` and `actions` are trusted HTML, not escaped: call sites pass
 * `t()` strings and their own markup. Never pass a person's text unescaped.
 */
export interface RoomHeadOptions {
  title: string;
  /** A short figure for the room, such as "41 colours". */
  count?: string;
  /** An extra class on the count, for code that reads the count by its old name. */
  countClass?: string;
  /** A help tip from `components/help-tip.ts`: its button and its popover. */
  tip?: { button: string; pop: string } | null;
  /** The room's own controls, set at the end of the row. */
  actions?: string;
  /** Extra classes on the head. */
  className?: string;
  /** An extra class on the title, for code that reads the title by its old name. */
  titleClass?: string;
  /** Attributes for the title, such as an id a section is labelled by. */
  titleAttrs?: string;
}

export function roomHead(o: RoomHeadOptions): string {
  const cls = ['room-head', o.tip ? 'help-tip-host' : '', o.className ?? ''].filter(Boolean).join(' ');
  return `<header class="${cls}"><h2 class="room-title${o.titleClass ? ` ${o.titleClass}` : ''}"${o.titleAttrs ? ` ${o.titleAttrs}` : ''}>${o.title}</h2>`
    + (o.tip ? o.tip.button : '')
    + (o.count ? `<span class="room-count${o.countClass ? ` ${o.countClass}` : ''}">${o.count}</span>` : '')
    + (o.actions ? `<div class="room-actions">${o.actions}</div>` : '')
    + (o.tip ? o.tip.pop : '')
    + '</header>';
}
