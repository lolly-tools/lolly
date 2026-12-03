// SPDX-License-Identifier: MPL-2.0
/**
 * Test fixture: a saved Lolly Design session shared with rules, for an invented
 * organisation (Harbour Shire Water), and a Design manifest double. Used by the Batch
 * tests of named fields, pages and sizes (plan 377); nothing in the app imports this file.
 */
import { addArtboardChoice, designVariants, makeDesignInput, newDesignToolDraft } from '@lolly/engine';
import type { ToolManifest } from '../../../../../engine/src/loader.ts';

/** Lolly Design's manifest as Batch reads it: a few of its own inputs and three formats. */
export const DESIGN_MANIFEST: ToolManifest = {
  id: 'design', name: 'Design', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
  render: { width: 1920, height: 1080, formats: ['png', 'svg', 'pdf'] },
  inputs: [
    { id: 'background', label: 'Background', type: 'color' },
    { id: 'guides', label: 'Guides', type: 'longtext' },
    { id: 'customCss', label: 'Custom CSS', type: 'longtext' },
    { id: 'boxes', label: 'Layers', type: 'blocks' },
    { id: 'pages', label: 'Pages', type: 'blocks' },
  ],
};

/**
 * A notice with two artboards (a 1080 square and a 1500 by 500 strip) and named
 * fields: a required headline of up to 40 characters on both artboards, a photo, a
 * badge colour, and a byline joined from a first and a last name. The draft also holds
 * an artboard choice, which Batch leaves out of the fields.
 */
export function noticeSession(over: { id?: string; maxLength?: number } = {}): Record<string, unknown> {
  const boxes: Array<Record<string, unknown>> = [
    { id: 'square', kind: 'frame', name: 'Square', x: 0, y: 0, w: 1080, h: 1080, order: 0 },
    { id: 'strip', kind: 'frame', name: 'Strip', x: 1200, y: 0, w: 1500, h: 500, order: 1 },
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Water main works', frame: 'square', x: 80, y: 80, w: 900, h: 200 },
    { id: 'photo', kind: 'image', name: 'Photo', image: { id: 'lolly/demo/lolly-spin' }, frame: 'square', x: 80, y: 400, w: 900, h: 500 },
    { id: 'badge', kind: 'box', name: 'Badge', bg: '#123456', frame: 'square', x: 0, y: 0, w: 100, h: 100 },
    { id: 'byline', kind: 'text', name: 'Byline', text: 'Mia Harbour', frame: 'square', x: 80, y: 960, w: 900, h: 60 },
    { id: 'strip-headline', kind: 'text', name: 'Headline', text: 'Water main works', frame: 'strip', x: 40, y: 40, w: 1400, h: 120 },
  ];
  const draft = newDesignToolDraft(designVariants(boxes, 1080, 1080, '#ffffff'), 'Harbour Shire Water notice');
  draft.id = over.id ?? 'design-harbour-notice';
  const headline = makeDesignInput(draft, 'headline', 'text')!;
  headline.input.id = 'headline'; headline.input.required = true; headline.input.maxLength = over.maxLength ?? 40;
  headline.targets.push({ variantId: 'strip', layerId: 'strip-headline', property: 'text' });
  makeDesignInput(draft, 'photo', 'image')!.input.id = 'photo';
  makeDesignInput(draft, 'badge', 'fill')!.input.id = 'badge';
  draft.inputs.push(
    { input: { id: 'first', label: 'First name', type: 'text', default: 'Mia' }, targets: [] },
    { input: { id: 'last', label: 'Last name', type: 'text', default: 'Harbour' }, targets: [] },
  );
  draft.recipes.push({ target: { variantId: 'square', layerId: 'byline', property: 'text' }, parts: [{ inputId: 'first' }, { literal: ' ' }, { inputId: 'last' }] });
  addArtboardChoice(draft);
  return { boxes, background: '#ffffff', guides: '', __designTool: draft };
}
