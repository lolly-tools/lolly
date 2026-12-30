// SPDX-License-Identifier: MPL-2.0
/**
 * The layouts of the three examples on a brand page: a poster, a title slide and a content slide.
 *
 * They are plain on purpose. Every layer is a shape or text that the browser-free renderer can
 * draw, so a page comes out complete on a machine with no browser, and each layout leaves room
 * for the mark. Design's starter templates change with taste and can hold pictures, layers for
 * other sizes and text that shrinks to fit, so a brand page does not read them.
 */
export const BRAND_PAGE_LAYOUTS: Readonly<Record<'poster' | 'slide-title' | 'slide-content', ReadonlyArray<Record<string, unknown>>>> = {
  'poster': [
    { id: 'frame', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, rot: 0, shape: 'rect', bg: 'var(--brand-surface, #ffffff)', clipChildren: true, name: 'Poster', layout: 'flex', layoutDirection: 'column', layoutJustify: 'space-between', layoutAlign: 'start', layoutPadTop: 110, layoutPadRight: 110, layoutPadBottom: 90, layoutPadLeft: 110 },
    { id: 'disc', kind: 'box', x: 1180, y: 240, w: 1040, h: 1040, rot: 0, shape: 'ellipse', bg: 'var(--brand-primary, #1e293b)', frame: 'frame', bleed: true, layoutAbsolute: true, layoutX: 1180, layoutY: 240 },
    { id: 'dot', kind: 'box', x: 1040, y: 660, w: 300, h: 300, rot: 0, shape: 'ellipse', bg: 'var(--brand-secondary, #94a3b8)', frame: 'frame', bleed: true, layoutAbsolute: true, layoutX: 1040, layoutY: 660 },
    { id: 'title', kind: 'text', x: 110, y: 110, w: 1320, h: 500, rot: 0, shape: 'rect', text: 'Bright ideas\nneed room.', fg: 'var(--brand-text, #0f172a)', fontSize: 168, align: 'left', valign: 'top', weight: '500', font: 'display', lineHeight: 1.04, pad: 0, frame: 'frame', layoutW: 'fill', layoutH: 'fixed' },
    { id: 'body', kind: 'text', x: 110, y: 930, w: 900, h: 60, rot: 0, shape: 'rect', text: 'Northwind Summit, 14 to 16 October', fg: 'var(--brand-text, #0f172a)', fontSize: 44, align: 'left', valign: 'top', weight: '400', font: 'sans', lineHeight: 1.15, pad: 0, frame: 'frame', layoutW: 'fill', layoutH: 'fixed' },
  ],
  'slide-title': [
    { id: 'slide1', kind: 'frame', x: 0, y: 0, w: 1920, h: 1080, rot: 0, shape: 'rect', bg: 'var(--brand-primary, #1e293b)', clipChildren: true, name: 'Title' },
    { id: 's1accent', kind: 'box', x: 1280, y: -340, w: 980, h: 980, rot: 0, shape: 'ellipse', bg: 'var(--brand-secondary, #94a3b8)', frame: 'slide1' },
    { id: 's1title', kind: 'text', x: 120, y: 430, w: 1200, h: 400, rot: 0, shape: 'rect', text: 'Quarterly\nreview', fg: 'var(--brand-on-primary, #ffffff)', fontSize: 196, align: 'left', valign: 'top', weight: '500', font: 'display', lineHeight: 1.04, pad: 0, frame: 'slide1' },
    { id: 's1body', kind: 'text', x: 120, y: 900, w: 1400, h: 60, rot: 0, shape: 'rect', text: 'Northline Studio, third quarter 2026', fg: 'var(--brand-on-primary, #ffffff)', fontSize: 44, align: 'left', valign: 'top', weight: '400', font: 'sans', lineHeight: 1.04, pad: 0, frame: 'slide1' },
  ],
  'slide-content': [
    { id: 'slide2', kind: 'frame', x: 2000, y: 0, w: 1920, h: 1080, rot: 0, shape: 'rect', bg: 'var(--brand-surface, #ffffff)', clipChildren: true, name: 'Figures' },
    { id: 's2accent', kind: 'box', x: 3380, y: 60, w: 960, h: 960, rot: 0, shape: 'ellipse', bg: 'var(--brand-secondary, #94a3b8)', frame: 'slide2' },
    { id: 's2title', kind: 'text', x: 2120, y: 110, w: 1240, h: 240, rot: 0, shape: 'rect', text: 'Three numbers\nthat moved', fg: 'var(--brand-text, #0f172a)', fontSize: 110, align: 'left', valign: 'top', weight: '500', font: 'display', lineHeight: 1.04, pad: 0, frame: 'slide2' },
    { id: 's2body', kind: 'text', x: 2120, y: 420, w: 1160, h: 520, rot: 0, shape: 'rect', text: '- 48% more teams on one design system\n- 3 days from brief to approved artwork\n- 12 formats from one source file', fg: 'var(--brand-text, #0f172a)', fontSize: 52, align: 'left', valign: 'top', weight: '400', font: 'sans', lineHeight: 1.45, pad: 0, frame: 'slide2' },
  ],
};
