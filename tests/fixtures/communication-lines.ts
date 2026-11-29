// SPDX-License-Identifier: MPL-2.0
/** An invented utility's notices and campaign mark. */
import type { BrandRuleV1 } from '../../packages/core/src/brand-system-v1.ts';

export const interpreterRule: BrandRuleV1 = {
  id: 'interpreter-line', label: 'Every notice carries the interpreter line', kind: 'required-line', roleIds: [],
  parameters: { communications: ['service-notice'], line: 'interpreter', text: 'Need an interpreter? Call {phone}.', minSize: { px: 14, pt: 7 }, quote: 'All notices must include the interpreter service line.' },
  requirement: 'required', origin: { kind: 'source', reference: 'Harbour Shire Water brand guide', locator: 'page 9' }, review: { state: 'draft' },
};
export const campaignMarkRule: BrandRuleV1 = {
  id: 'campaign-mark', label: 'The campaign mark is for community work', kind: 'mark-use', roleIds: [],
  parameters: { marks: ['harbour/logo/community-campaign*'], only: ['community-campaign'] },
  requirement: 'required', origin: { kind: 'manual', author: 'Harbour Shire Water' }, review: { state: 'approved', authority: 'Harbour Shire Water' },
};
export const harbourTokens = {
  $extensions: { 'com.suse.lolly': {
    communications: [{ id: 'service-notice', label: 'Service notice' }, { id: 'community-campaign', label: 'Community campaign' }],
    brandSystem: { schemaVersion: 1, id: 'harbour', label: 'Harbour Shire Water', roles: [], bindings: [], rules: [interpreterRule, campaignMarkRule] },
  } },
};
export function notice(withLine = true, width = 600, height = 300): Record<string, unknown> {
  return {
    $communication: 'service-notice',
    ...(withLine ? { $fields: { phone: { type: 'text', label: 'Interpreter phone' } } } : {}),
    boxes: [
      { id: 'notice', kind: 'frame', name: 'Service notice', x: 0, y: 0, w: width, h: height, bg: '#ffffff' },
      { id: 'panel', kind: 'box', frame: 'notice', x: 10, y: 10, w: 40, h: 40, bg: '#000000' },
      ...(withLine ? [{ id: 'interpreter', kind: 'text', frame: 'notice', x: 10, y: 70, w: width - 20, h: 60,
        fontSize: 14, pad: 0, weight: '400', align: 'left', valign: 'top', fg: '#000000',
        text: 'Need an interpreter? Call 555 0142.', $line: 'interpreter', $text: 'Need an interpreter? Call {{phone}}.' }] : []),
    ],
  };
}
