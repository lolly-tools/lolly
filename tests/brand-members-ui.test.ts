// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 391 M5 unit tests: Rules room members list (D1), tool Design system
 * member select control, and Projects gallery member chip.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { membersHtml } from '../shells/web/src/lib/design-system/rooms/usage.ts';
import { sessionTile } from '../shells/web/src/folder-tiles.ts';

function harbourMembersDoc(members: unknown[]): Record<string, unknown> {
  return {
    $themes: [
      {
        id: 'uplift',
        name: 'Uplift',
        group: 'colourway',
        $extensions: { 'com.suse.lolly': { axis: { kind: 'colourway' } } },
        selectedTokenSets: { base: 'enabled' },
      },
    ],
    $extensions: {
      'com.suse.lolly': { members },
    },
    base: {
      color: {
        semantic: {
          surface: { $type: 'color', $value: '#ffffff' },
        },
      },
    },
  };
}

test('M5: Rules room membersHtml uses D1 kind plural heading when all members share one kind', () => {
  const doc = harbourMembersDoc([
    {
      id: 'uplift',
      label: 'Uplift',
      kind: 'programme',
      state: 'current',
      line: 'Put AI to work in your business',
      selection: { colourway: 'uplift' },
      marks: { light: 'harbour/uplift/mark', dark: 'harbour/uplift/mark-reverse' },
    },
    {
      id: 'coastline',
      label: 'Coastline',
      kind: 'programme',
      state: 'planned',
    },
  ]);
  const html = membersHtml(doc);
  assert.match(html, /<h2>Programmes<\/h2>/);
  assert.match(html, /data-usage-member="uplift"/);
  assert.match(html, /Put AI to work in your business/);
  assert.match(html, /colourway: uplift/);
  assert.match(html, /data-member-state="current"/);
  assert.match(html, /data-member-state="planned"/);
});

test('M5: Rules room membersHtml falls back to Members heading for mixed kinds and hides when absent', () => {
  assert.equal(membersHtml({ color: {} }), '');
  const doc = harbourMembersDoc([
    { id: 'uplift', label: 'Uplift', kind: 'programme', state: 'current' },
    { id: 'k-lite', label: 'K-Lite', kind: 'project', state: 'retired', replacedBy: 'k-core' },
    { id: 'k-core', label: 'K-Core', kind: 'project', state: 'current' },
  ]);
  const html = membersHtml(doc);
  assert.match(html, /<h2>Members<\/h2>/);
  assert.match(html, /data-member-state="retired"/);
  assert.match(html, /Replaced by k-core/);
});

test('M5: Projects gallery sessionTile renders member chip beside design system chip when member is set', () => {
  const withMember = sessionTile(
    {
      slot: 'session-1',
      toolId: 'design',
      label: 'Uplift autumn poster',
      updatedAt: '2026-12-04T10:00:00Z',
      designSystem: { id: 'harbour', label: 'Harbour Shire Water' },
      member: 'uplift',
    },
    { toolName: 'Design', memberLabel: 'Uplift' },
  );
  assert.match(withMember, /tile-badge--system">Harbour Shire Water<\/span>/);
  assert.match(withMember, /tile-badge--member" data-member-chip="uplift">Uplift<\/span>/);

  const withoutMember = sessionTile(
    {
      slot: 'session-2',
      toolId: 'design',
      label: 'Plain poster',
      updatedAt: '2026-12-04T10:00:00Z',
      designSystem: { id: 'harbour', label: 'Harbour Shire Water' },
    },
    { toolName: 'Design' },
  );
  assert.doesNotMatch(withoutMember, /tile-badge--member/);
  assert.doesNotMatch(withoutMember, /tile-badge--system/);
});
