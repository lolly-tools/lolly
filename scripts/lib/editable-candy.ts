// SPDX-License-Identifier: MPL-2.0
import { JSDOM } from 'jsdom';
import { candyMark, glint, light, type CandyLook } from './candy-mark.ts';

function colour(base: string, pigment: string, screen: boolean) {
  const channels = (hex: string) =>
    hex
      .slice(1)
      .match(/../g)!
      .map((c) => Number.parseInt(c, 16));
  const ground = channels(base);
  return (
    '#' +
    channels(pigment)
      .map((v, i) => {
        const b = ground[i]!;
        const result = screen ? 255 - ((255 - b) * (255 - v)) / 255 : (b * v) / 255;
        return Math.round(result).toString(16).padStart(2, '0');
      })
      .join('')
  );
}

// The editable edition carries no CSS, clones or transforms. Each blade and
// each end of the curl is a real, individually selectable closed path.
export function editableMark(look: CandyLook = light) {
  const doc = new JSDOM(candyMark(look, 'design'), { contentType: 'image/svg+xml' }).window
    .document;
  const root = doc.documentElement;
  const group = root.querySelector('g')!;
  const spark = glint(look.stripe);
  const pigment = colour(look.base, look.stripe, !!look.reverse);
  // Split the difference between reflection on the stripe and on the sugar.
  // This keeps a translucent, editable fill where the live mark uses screen.
  const reflection = colour(
    colour(pigment, spark, true),
    look.reverse ? '#101010' : '#888888',
    true
  );
  const solid = (el: Element, title: string) => {
    el.setAttribute('id', title.toLowerCase().replaceAll(' ', '-'));
    el.setAttribute('data-name', title);
    el.setAttributeNS('http://www.inkscape.org/namespaces/inkscape', 'inkscape:label', title);
    el.removeAttribute('style');
    el.removeAttribute('class');
  };
  root.setAttributeNS(
    'http://www.w3.org/2000/xmlns/',
    'xmlns:inkscape',
    'http://www.inkscape.org/namespaces/inkscape'
  );
  const children = [...group.children];
  for (const [i, label] of ['Outer ring', 'Middle ring', 'Centre curl'].entries()) {
    const ring = doc.createElementNS(root.namespaceURI, 'g');
    solid(ring, label);
    const [shadow, body, swirl, roll, key, shine] = children.slice(i * 6, i * 6 + 6);
    if (!shadow || !body || !swirl || !roll || !key || !shine)
      throw new Error('Incomplete candy layers');
    solid(shadow, label + ' shadow');
    solid(body, label + ' base');
    solid(roll, label + ' rim');
    solid(key, label + ' shading');
    const stripe = swirl.querySelector('path')!;
    const pieces = stripe.getAttribute('d')!.split('M').slice(1);
    const paths = pieces.map((d, j) => {
      const part = stripe.cloneNode(false) as Element;
      solid(part, label + (i === 2 ? ' arm ' : ' stripe ') + (j + 1));
      part.setAttribute('d', 'M' + d);
      part.setAttribute('fill', pigment);
      return part;
    });
    const highlights = [...shine.children];
    for (const [j, path] of highlights.entries()) {
      solid(path, label + (j ? ' reflected light' : ' highlight'));
      if (path.getAttribute('fill') === spark) path.setAttribute('fill', reflection);
      const opacity = Number(path.getAttribute('fill-opacity'));
      path.setAttribute(
        'fill-opacity',
        String(Math.round(opacity * (look.reverse ? 100 : 68)) / 100)
      );
    }
    ring.append(shadow, body, ...paths, roll, key, ...highlights);
    root.append(ring);
  }
  group.remove();
  for (const stop of root.querySelectorAll('radialGradient[id^=shine] stop'))
    stop.setAttribute('stop-color', reflection);
  for (const el of root.querySelectorAll('[d]')) {
    const d = el
      .getAttribute('d')!
      .replace(/\d+\.\d+/g, (n) => String(Number(Number(n).toFixed(3))));
    el.setAttribute('d', d.replace(/([ACZ])/g, ' $1 ').trim());
  }
  const lines = (el: Element, indent: string): string => {
    const open =
      '<' +
      el.tagName +
      [...el.attributes].map((a) => ' ' + a.name + '="' + a.value + '"').join('') +
      (el.children.length ? '' : '/');
    if (!el.children.length) return indent + open + '>';
    return [
      indent + open + '>',
      ...[...el.children].map((c) => lines(c, indent + '  ')),
      indent + '</' + el.tagName + '>',
    ].join('\n');
  };
  return lines(root, '') + '\n';
}
