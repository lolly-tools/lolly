// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { setOrgFirstExperience } from '../lib/org-first-experience.ts';
import type { GalleryTool } from './gallery.ts';
import { firstMinuteCardMarkup, resolveFirstMinutePiece } from './gallery-first-minute.ts';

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

test('first-minute tile resolves on a fresh visit and vanishes once any work is saved', () => {
  setOrgFirstExperience(null);
  const fresh = resolveFirstMinutePiece({
    savedCount: 0,
    userTemplateCount: 0,
    tools,
    hiddenTools: new Set(),
    capabilities: undefined,
    darkTheme: false,
    programmeMember: false,
  });
  assert.ok(fresh, 'fresh visit gets a ready starting piece');
  assert.equal(fresh!.tool.id, 'design');
  assert.equal(fresh!.templateId, 'social-card');
  assert.equal(fresh!.title, 'Launch card');
  assert.equal(fresh!.href, '#/tool/design?template=social-card');

  const html = firstMinuteCardMarkup(fresh!, false);
  assert.match(html, /data-first-minute="design"/);
  assert.match(html, /href="#\/tool\/design\?template=social-card"/);
  assert.match(html, /Swap the mark, change the words, export\./);

  const returning = resolveFirstMinutePiece({
    savedCount: 1,
    userTemplateCount: 0,
    tools,
    hiddenTools: new Set(),
    capabilities: undefined,
    darkTheme: false,
    programmeMember: false,
  });
  assert.equal(returning, null, 'returning person with saved work never sees the tile');

  const utilitiesView = resolveFirstMinutePiece({
    only: 'utility',
    savedCount: 0,
    userTemplateCount: 0,
    tools,
    hiddenTools: new Set(),
    capabilities: undefined,
    darkTheme: false,
    programmeMember: false,
  });
  assert.equal(utilitiesView, null, 'Utilities view never renders the gallery starter tile');
});

test('instance firstPiece policy chooses a custom starter piece or turns the tile off', () => {
  try {
    setOrgFirstExperience({ firstPiece: { mode: 'off' } });
    assert.equal(
      resolveFirstMinutePiece({
        savedCount: 0,
        userTemplateCount: 0,
        tools,
        hiddenTools: new Set(),
        capabilities: undefined,
        darkTheme: false,
        programmeMember: false,
      }),
      null,
    );

    setOrgFirstExperience({ firstPiece: { mode: 'custom', toolId: 'qr-code', templateId: 'wifi' } });
    const custom = resolveFirstMinutePiece({
      savedCount: 0,
      userTemplateCount: 0,
      tools,
      hiddenTools: new Set(),
      capabilities: undefined,
      darkTheme: false,
      programmeMember: false,
    });
    assert.ok(custom);
    assert.equal(custom!.tool.id, 'qr-code');
    assert.equal(custom!.templateId, 'wifi');
    assert.equal(custom!.href, '#/tool/qr-code?template=wifi');
  } finally {
    setOrgFirstExperience(null);
  }
});
