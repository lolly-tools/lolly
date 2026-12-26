// SPDX-License-Identifier: MPL-2.0
import { PACK_PARAM, packQuery } from '../../../../engine/src/url-pack.ts';

// Each link describes a fresh, editable tool document. No session, asset
// handles or automatic export flags travel with an example.
function pavilion() {
  const boxes: Record<string, unknown>[] = [];
  const ink = '#132d30';
  const paper = '#f5f0e6';
  const terracotta = '#cf5537';
  const boards = [
    ['Tidal House', 'A pavilion on the river', 'Elevation'],
    ['Open edges', 'Deep eaves shade the west terrace.', 'Section'],
    ['A quiet court', 'An open courtyard brings light inside.', 'Plan'],
  ] as const;
  boards.forEach(([title, note, name], index) => {
    const frame = 'board' + index;
    const left = index * 1360;
    const dark = index === 1;
    const fg = dark ? paper : ink;
    const bg = dark ? ink : paper;
    boxes.push({ id: frame, kind: 'frame', name, x: left, y: 0, w: 1280, h: 720, bg });
    function add(x: number, y: number, w: number, h: number, props: Record<string, unknown>) {
      boxes.push({ id: 'part' + boxes.length, frame, x: left + x, y, w, h, ...props });
    }
    const rect = (x: number, y: number, w: number, h: number, fill: string) =>
      add(x, y, w, h, { kind: 'box', bg: fill });
    function text(y: number, value: string, fontSize: number, weight = 400) {
      add(70, y, 1140, fontSize * 1.38, {
        kind: 'text',
        text: value,
        fg,
        fontSize,
        weight,
        align: 'left',
        valign: 'top',
      });
    }
    rect(0, 0, 1280, 720, bg);
    text(
      42,
      'FIELD STUDIO      /      RIVER SERIES                                      0' +
        (index + 1) +
        '     ' +
        name.toUpperCase(),
      20,
      600
    );
    rect(70, 91, 1140, 2, fg);
    text(110, title, 82, 600);
    text(219, note, 28);
    if (index === 2) {
      rect(310, 312, 660, 316, fg);
      rect(324, 326, 632, 288, bg);
      rect(514, 390, 250, 164, terracotta);
      for (const x of [435, 830]) rect(x, 326, 9, 288, fg);
      for (const x of [325, 830]) rect(x, 460, 126, 9, fg);
    } else {
      add(848, 291, 218, 218, { kind: 'box', bg: terracotta, radius: 109 });
      rect(70, 610, 1140, 6, fg);
      rect(163, 403, 905, 20, fg);
      rect(247, 423, 733, 187, dark ? '#477776' : '#b7c4bb');
      for (let i = 0; i < 9; i++) rect(247 + 91 * i, 423, 9, 187, fg);
      rect(430, 423, 182, 187, fg);
      rect(238, 579, 760, 31, fg);
      if (dark) rect(522, 460, 66, 119, terracotta);
    }
  });
  return { w: '1280', h: '720', boxes: JSON.stringify(boxes), transition: 'fade' };
}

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
    tool: 'card',
    values: {
      kind: 'title-card',
      size: 'hd-16x9',
      heading: 'Common Ground',
      eyebrow: 'FIELDWORK   /   2027',
      subheading: 'Design and the city    ·    Brisbane',
      style: 'contrast',
      ground: 'ink',
      brandLogo: 'true',
      contentLayout: 'text',
    },
  },
  destination: {
    tool: 'street-map',
    values: {
      city: 'Brisbane',
      theme: 'poster',
      frame: 'poster',
      heading: 'Brisbane',
      subheading: 'A weekend on the river',
      showTitle: 'true',
      showCoordinates: 'true',
      roadColor: '#133d39',
      waterColor: '#df5f38',
      background: '#fff1dc',
      w: '1080',
      h: '1350',
    },
  },
  product: {
    tool: '3d-studio',
    values: {
      source: 'primitive',
      primitive: 'torus',
      studio: 'electric',
      outputMode: 'scene',
      backdrop: 'gradient',
      colorA: '#e1ae72',
      finishA: 'metal',
      colorB: '#d6fff3',
      finishB: 'chrome',
      background: '#0b2022',
      background2: '#406e72',
      floor: 'matte',
      floorColor: '#12292f',
      pedestal: 'true',
      motion: 'hover',
      cameraMotion: 'reveal',
      duration: '5',
      w: '1920',
      h: '1080',
    },
  },
  architecture: { tool: 'design', values: pavilion() },
} as const;
export type Example = keyof typeof releaseExamples;
export async function exampleUrl(id: Example): Promise<string> {
  const { tool, values } = releaseExamples[id];
  const query = new URLSearchParams(values).toString();
  const token = query.length > 1500 ? await packQuery(query) : null;
  return '/t/' + tool + '?' + (token ? PACK_PARAM + '=' + token : query);
}
