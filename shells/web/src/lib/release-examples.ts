// SPDX-License-Identifier: MPL-2.0
import { PACK_PARAM, packQuery } from '../../../../engine/src/url-pack.ts';

// Keep the conference opener editable down to the individual rings.
function conferenceSlide() {
  const primary = '{color.semantic.primary}';
  const secondary = '{color.semantic.secondary}';
  const ink = '{color.semantic.on-primary}';
  const type = {
    kind: 'text', frame: 'slide', font: 'display', weight: '500',
    lineHeight: 1, align: 'left', valign: 'top', fg: ink, pad: 0,
  };
  return [
    { id: 'slide', kind: 'frame', x: 0, y: 0, w: 1280, h: 720, bg: primary, name: 'Slide' },
    ...[secondary, primary, ink, primary, secondary, primary, ink].map((bg, i) => ({
      id: 'ring' + i, kind: 'box', frame: 'slide', shape: 'circle', bg,
      x: 710 + i * 59, y: 190 + i * 59, w: 820 - i * 118, h: 820 - i * 118,
    })),
    { ...type, id: 'number', x: 64, y: 190, w: 860, h: 230, text: '45,100', fontSize: 220, weight: '600' },
    { ...type, id: 'label', x: 70, y: 430, w: 640, h: 60, text: 'people through the doors', fontSize: 44 },
    { ...type, id: 'event', x: 70, y: 56, w: 400, h: 50, text: 'Form 2027', fontSize: 36 },
  ];
}

// Each link describes a fresh, editable tool document. No session, asset
// handles or automatic export flags travel with an example.
export const releaseExamples = {
  scenery: {
    tool: '3d-studio',
    values: {
      source: 'scenery',
      landscape: 'city',
      daylight: 'day',
      journey: 'still',
      w: '1920',
      h: '1080',
    },
  },
  conference: {
    tool: 'design',
    values: {
      w: '1280',
      h: '720',
      _themes: JSON.stringify({ '': 'dark', colourway: 'afternoon' }),
      boxes: JSON.stringify(conferenceSlide()),
    },
  },
  destination: {
    tool: 'street-map',
    values: {
      city: 'Noosa',
      view: '0.0269231,493.11,487.98,900,900',
      theme: 'light',
      frame: 'bleed',
      mapStyle: 'cutout',
      background: '#f39dbd',
      roadColor: '#da1889',
      showBuildings: 'true',
      buildingColor: '#f9f7ef',
      showParks: 'true',
      parkColor: '#ace1ad',
      showWater: 'true',
      showCredit: 'true',
      waterWeight: '4',
      majorRoadWeight: '7',
      minorRoadWeight: '2.8',
      w: '900',
      h: '900',
    },
  },
  mascot: {
    tool: 'fauna-mascots',
    values: {
      animal: 'ibis',
      pose: 'presenting',
      wear: 'headphones',
      accent: 'music',
      medium: 'clay',
      orbit: '30',
      light: 'soft',
    },
  },
  chart: {
    tool: 'chart',
    values: {
      w: '1280',
      h: '800',
      _themes: JSON.stringify({ '': 'dark', colourway: 'spring' }),
      chartType: 'line',
      data: 'Week,This year,Last year\n1,310,280\n2,640,520\n3,1180,790\n4,1720,1100\n5,2550,1460\n6,3680,1930\n7,5020,2480\n8,6100,3150',
      heading: 'Twice the pace of last year',
      subheading: 'Tickets sold, eight weeks before doors',
      lineWidth: '7',
      showPoints: '1',
      showValues: '0',
      transparentBg: '0',
      background: '{color.semantic.surface}',
    },
  },
  // Music lives in Tools but opens a shell view, with no catalog manifest.
  music: { tool: null, values: { style: 'sugar', seed: '7', bars: '64' } },
} as const;
export type Example = keyof typeof releaseExamples;
export async function exampleUrl(id: Example): Promise<string> {
  const { tool, values } = releaseExamples[id];
  const query = new URLSearchParams(values).toString();
  if (tool === null) return '/#/music?' + query;
  const token = query.length > 1500 ? await packQuery(query) : null;
  return '/t/' + tool + '?' + (token ? PACK_PARAM + '=' + token : query);
}
