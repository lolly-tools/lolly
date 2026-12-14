// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { setOrgFirstExperience } from '../lib/org-first-experience.ts';
import type { GalleryTool } from './gallery.ts';
import { renderFirstMinuteMarkup } from './gallery-first-minute.ts';

const tools: GalleryTool[] = [
  {
    id: 'design',
    name: 'Lolly Design',
    category: 'designer',
    formats: ['png', 'svg'],
    templates: [
      { id: 'social-card', name: 'Launch card' },
      { id: 'poster', name: 'Event poster' },
    ],
  } as unknown as GalleryTool,
  {
    id: 'qr-code',
    name: 'QR Code',
    category: 'everyone',
    formats: ['svg', 'png'],
    templates: [{ id: 'wifi', name: 'Wi-Fi sign' }],
  } as unknown as GalleryTool,
  {
    id: 'trim',
    name: 'Trim',
    category: 'utility',
    formats: ['mp4'],
  } as unknown as GalleryTool,
];

const fresh = {
  savedCount: 0,
  userTemplateCount: 0,
  tools,
  hiddenTools: new Set<string>(),
  capabilities: undefined,
  programmeMember: false,
};

test('a fresh Tools gallery opens without a starter card', () => {
  setOrgFirstExperience(null);
  assert.equal(renderFirstMinuteMarkup(fresh), '');
  assert.equal(renderFirstMinuteMarkup({ ...fresh, policy: { mode: 'default' } }), '');
  assert.equal(renderFirstMinuteMarkup({ ...fresh, policy: { mode: 'off' } }), '');
});

test('only an available, explicitly configured workspace starter is shown', () => {
  const policy = { mode: 'custom', toolId: 'qr-code', templateId: 'wifi' } as const;
  try {
    setOrgFirstExperience({ firstPiece: policy });
    assert.match(renderFirstMinuteMarkup(fresh), /href="#\/tool\/qr-code\?template=wifi"/);
    for (const args of [
      { savedCount: 1 }, { userTemplateCount: 1 }, { only: 'utility' },
      { programmeMember: true }, { hiddenTools: new Set(['qr-code']) },
      { policy: { ...policy, toolId: 'missing' } }, { policy: { ...policy, templateId: 'missing' } },
    ]) {
      assert.equal(renderFirstMinuteMarkup({ ...fresh, ...args }), '');
    }
  } finally {
    setOrgFirstExperience(null);
  }
});
