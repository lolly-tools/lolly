// SPDX-License-Identifier: MPL-2.0
const dbTextCache = new Map();
export async function dbTextMetrics(S) {
  const faces = {};
  if (host.text?.fontUrl) {
    for (const weight of new Set([S.labelWeight, 400, 500, 600])) {
      try { faces[weight] = await host.text.fontUrl(S.brand.font, { weight: weight }); }
      catch (_err) { faces[weight] = null; }
    }
  }
  return async (text, size, weight) => {
    const face = faces[weight], key = JSON.stringify([face, S.brand.font, size, weight, text]);
    if (dbTextCache.has(key)) {
      const cached = dbTextCache.get(key);
      if (cached.missing) note('Some characters are missing from the design-system font. Check their appearance before exporting.');
      return cached.width;
    }
    let width, missing = false;
    if (face && host.text?.toPath) {
      try {
        const shaped = await host.text.toPath({ text: text, fontUrl: face.url, fontSize: size, variations: face.variations });
        missing = !!shaped.notdef;
        if (missing) note('Some characters are missing from the design-system font. Check their appearance before exporting.');
        else width = shaped.advanceWidth;
      } catch (_err) { note('Font measurement is unavailable. Check long labels before exporting.'); }
    }
    if (!Number.isFinite(width)) {
      width = Array.from(text).reduce((sum, ch) => sum + (/[\u2e80-\uffff]/.test(ch) ? 1 : /[ilI.,' ]/.test(ch) ? 0.28 : /[MW@]/.test(ch) ? 0.9 : 0.57) * size, 0);
    }
    if (dbTextCache.size > 6000) dbTextCache.clear();
    dbTextCache.set(key, { width, missing }); return width;
  };
}
export async function dbWrap(text, width, size, weight, measure) {
  if (!trim(text)) return [];
  if (String(text).length > 1600) throw new Error('Keep each card label and detail below 1600 characters.');
  if (!String(text).includes('\n') && await measure(text, size, weight) <= width) return [String(text).trim()];
  const segments = typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment) : Array.from(text);
  let lines = [], current = '', lastSpace = -1;
  for (const ch of segments) {
    if (ch === '\n') { lines.push(current.trim()); current = ''; lastSpace = -1; continue; }
    const candidate = current + ch;
    if (current && await measure(candidate, size, weight) > width) {
      if (lastSpace > 0) { lines.push(current.slice(0, lastSpace).trim()); current = current.slice(lastSpace + 1) + ch; }
      else { lines.push(current.trim()); current = ch; }
      lastSpace = current.lastIndexOf(' ');
    } else { current = candidate; if (/\s/.test(ch)) lastSpace = current.length - 1; }
    if (lines.length >= 12) { note('Some text exceeds twelve lines. Widen the card or shorten the text.'); lines[11] += '…'; return lines; }
  }
  if (current.trim()) lines.push(current.trim());
  return lines;
}
// Keep the decorations within rectangular cards. Imported shapes keep their
// ports and text boxes. A supplied image always gets the illustration space.
export function dbIllustration(n, S) {
  return n.illustration && n.illustration !== 'auto' ? n.illustration : S.inp.cardMaterial;
}
export function dbIllustrationWidth(n, S, w) {
  if (n.image || !['box', 'rounded'].includes(n.shape) || !['tiles', 'chip', 'paper', 'client', 'cloud', 'storage', 'shield', 'leaf'].includes(dbIllustration(n,S))) return 0;
  if (S.cardLayout !== 'row' || ['ascii', 'pikchr'].includes(S.sourceInput) || w - S.cardPadV * 2 < 144) return 0;
  return Math.min(64, w * 0.27);
}
export function dbFace(n, S, inset) {
  const x = n.x + inset, y = n.y + inset, w = n.w - inset * 2, h = n.h - inset * 2;
  const cut = Math.max(0, Math.min(15, n.w / 6, n.h / 4) - inset * 0.6);
  const point = (a, b) => f2(x + a) + ' ' + f2(y + b);
  if (S.inp.cardMaterial === 'leaf') {
    const r = Math.min(40, h*0.48, w*0.3);
    return 'M'+point(0,0)+'L'+point(w-r,0)+'Q'+point(w,0)+' '+point(w,r)+'L'+point(w,h)+'L'+point(r,h)+'Q'+point(0,h)+' '+point(0,h-r)+'Z';
  }
  if (S.inp.cardMaterial === 'pencil') {
    return 'M'+point(1,2)+'Q'+point(w*0.38,-2)+' '+point(w-1,1)+'Q'+point(w-4,h*0.52)+' '+point(w,h-2)+'Q'+point(w*0.45,h+1)+' '+point(2,h)+'Q'+point(-1,h*0.42)+' '+point(1,2)+'Z';
  }
  if (S.inp.cardMaterial === 'chip') return 'M' + point(cut,0) + 'L' + point(w-cut,0) + 'L' + point(w,cut) + 'L' + point(w,h-cut) + 'L' + point(w-cut,h) + 'L' + point(cut,h) + 'L' + point(0,h-cut) + 'L' + point(0,cut) + 'Z';
  if (S.inp.cardMaterial === 'paper') return 'M' + point(0,0) + 'L' + point(w-cut,0) + 'L' + point(w,cut) + 'L' + point(w,h) + 'L' + point(0,h) + 'Z';
  return roundedRectPath(x, y, w, h, rectRx(n.shape, n.w, n.h, S) - inset);
}
export function dbSide(d, fill, stroke, width, S) {
  const shade = S.inp.cardShading;
  if (shade !== 'extruded' && shade !== 'offset') return '';
  const shifted = (x, y, colour) => '<g transform="translate(' + x + ' ' + y + ')">' + dbFill(d, colour) + (width ? dbStroke(d, stroke, width) : '') + '</g>';
  if (shade === 'offset') return shifted(7, 7, stroke);
  const side = dbMix(fill, stroke, 0.52);
  return shifted(0, 10, dbMix(side, stroke, 0.38)) + shifted(0, 6, side) + shifted(0, 2, dbMix(fill, '#ffffff', 0.45));
}
export function dbSurface(n, S, fill, stroke, width) {
  let out = '';
  if (S.inp.cardShading === 'bevel' && Math.min(n.w,n.h) > 22) {
    const edge = dbFace(n, S, 3);
    out += dbStroke(edge, dbMix(fill, '#ffffff', 0.38), 5);
    out += '<g transform="translate(0 1.5)">' + dbStroke(edge, dbMix(fill, '#061225', 0.48), 3) + '</g>';
    out += dbFill(dbFace(n, S, 5), fill);
  }
  if (S.inp.cardMaterial === 'pencil' && width) {
    const x = n.x, y = n.y, r = x+n.w, b = y+n.h;
    out += dbStroke('M'+f2(x-4)+' '+f2(y-1)+'L'+f2(r+3)+' '+f2(y+2)+'M'+f2(r+2)+' '+f2(y-4)+'L'+f2(r-2)+' '+f2(b+3)
      +'M'+f2(r+4)+' '+f2(b+1)+'L'+f2(x-2)+' '+f2(b-2)+'M'+f2(x-1)+' '+f2(b+4)+'L'+f2(x+2)+' '+f2(y-4),stroke,width*0.52,0.8);
  }
  if (S.inp.cardMaterial === 'paper') {
    const r = Math.min(15, n.w / 6, n.h / 4), x = n.x + n.w - r;
    const fold = 'M' + f2(x) + ' ' + f2(n.y) + 'L' + f2(x) + ' ' + f2(n.y+r) + 'L' + f2(x+r) + ' ' + f2(n.y+r) + 'Z';
    out += dbFill(fold, dbMix(fill, stroke, 0.35)) + (width ? dbStroke(fold, stroke, width * 0.75) : '');
  }
  if (S.inp.cardMaterial === 'chip' && n.w > 80) {
    for (let i = 0; i < 3; i++) out += dbFill(roundedRectPath(n.x+n.w-44+i*8, n.y+n.h-11, 5, 3, 1), stroke, 1-i*0.27);
  }
  const space = dbIllustrationWidth(n,S,n.w);
  if (!space) return out;
  const x = n.x + S.cardPadV + space * 0.39, y = n.y + n.h / 2;
  const art = dbIllustration(n, S);
  const accent = dbInk(fill, relLuminance(fill) < 0.16 ? dbMix(n.accent, '#ffffff', 0.38) : n.accent, 3);
  const tone = dbMix(accent, fill, 0.48);
  out += '<g transform="translate(' + f2(x) + ' ' + f2(y) + ') scale(' + f2(Math.min(space/64, n.h/72)) + ')">';
  if (art === 'leaf') {
    out += dbFill('M-15 14Q-24 -24 22 -22Q21 17 -15 14Z',accent);
    out += dbFill('M-15 14Q-24 -24 22 -22Q1 -9 -15 14Z',tone);
    out += dbStroke('M-21 22Q-5 0 14 -15M-6 4L-6 -9M1 -3L11 -3',accent,2.5);
    out += dbStroke('M-12 11Q-1 -2 14 -15M-6 4L-6 -9M1 -3L11 -3',fill,1.5);
  } else if (art === 'client') {
    out += dbFill(roundedRectPath(-23,-19,46,33,5), accent) + dbFill(roundedRectPath(-19,-15,38,25,2), fill);
    out += dbFill('M-18 -14L8 -14L-15 9L-18 9Z', tone);
    out += dbFill('M-5 13L5 13L7 19L-7 19Z', accent) + dbFill(roundedRectPath(-14,18,28,4,2), accent);
  } else if (art === 'cloud') {
    out += dbFill('M-14 16C-30 16 -31 -6 -17 -8C-14 -25 10 -25 14 -9C30 -9 31 16 15 16Z', accent);
    out += dbStroke('M-13 -6C-11 -15 0 -18 6 -12', fill, 3, 0.75);
  } else if (art === 'shield') {
    out += dbFill('M0 -25L21 -17L20 0Q18 16 0 25Q-18 16 -20 0L-21 -17Z', accent);
    out += dbFill('M0 -21L17 -15L16 0Q14 13 0 20Z', tone);
    out += dbStroke('M-10 -1L-3 6L10 -8', dbInk(accent, fill, 4.5), 4);
  } else if (art === 'storage') {
    for (let i = 1; i >= -1; i--) {
      const y = 13*i;
      out += dbFill(roundedRectPath(-20,y-4,40,11,4), accent);
      out += dbFill(circlePath(-13,y+1.5,2),fill) + dbFill(roundedRectPath(4,y,11,3,1.5),tone);
    }
  } else if (art === 'tiles') {
    for (let i = 1; i >= -1; i--) {
      out += '<g transform="translate(0 ' + (i*11-2) + ')">';
      out += dbFill('M-24 0L0 12L0 18L-24 6Z', dbMix(accent, '#071326', 0.3));
      out += dbFill('M24 0L0 12L0 18L24 6Z', accent);
      out += dbFill('M-24 0L0 -12L24 0L0 12Z', i === -1 ? dbMix(accent, '#ffffff', 0.36) : tone);
      out += dbFill('M-24 0L0 12L24 0L0 10Z', '#ffffff', 0.66) + '</g>';
    }
  } else if (art === 'chip') {
    for (let t = -12; t <= 12; t += 8) {
      out += dbStroke('M-23 ' + t + 'L23 ' + t, accent, 2.5) + dbStroke('M' + t + ' -23L' + t + ' 23', accent, 2.5);
    }
    out += dbFill(roundedRectPath(-18,-18,36,36,5), accent) + dbFill(roundedRectPath(-15,-15,30,30,3), fill);
    out += dbFill(roundedRectPath(-10,-10,20,20,2), tone) + dbFill(roundedRectPath(-6,-6,12,12,1), accent);
  } else {
    let seal = '';
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16, r = i % 2 ? 22 : 26;
      seal += (i ? 'L' : 'M') + f2(Math.cos(a)*r) + ' ' + f2(Math.sin(a)*r);
    }
    out += dbFill(seal+'Z', accent);
    if (n.stage) out += dbText(0, 7, String(n.stage).padStart(2,'0'), n.stage < 100 ? 21 : 16, 800, dbInk(accent, fill, 4.5), 'middle');
    else out += dbFill('M0 -16L4 -4L16 0L4 4L0 16L-4 4L-16 0L-4 -4Z', fill);
  }
  return out + '</g>';
}

export async function dbMeasureNodes(nodes, S) {
  S.measure = await dbTextMetrics(S);
  for (const n of nodes) {
    let cardWidth = n.w || S.cardWidth, width = cardWidth - 2 * S.cardPadV;
    const illustration = dbIllustrationWidth(n,S,cardWidth);
    width -= illustration;
    if (n.image && S.cardLayout === 'row') width -= S.rowImgSide + S.imgGap;
    if (n.shape === 'diamond') width = cardWidth * 0.5 - 2 * S.cardPadV;
    if (n.shape === 'hexagon') width -= 32;
    if (n.shape === 'circle' || n.shape === 'ellipse') width *= 0.7;
    n.lines = await dbWrap(n.label, Math.max(40, width), S.labelSize, S.labelWeight, S.measure);
    n.details = await dbWrap(n.detail, Math.max(40, width), S.detailSize, 400, S.measure);
    n.textHeight = n.lines.length * S.labelLH + (n.details.length ? n.details.length * S.detailLH + 5 : 0);
    n.measuredHeight = Math.max(illustration ? 88 * S.scale : 0, 60 * S.scale, 2 * S.cardPadV + (S.cardLayout === 'row' ? Math.max(S.rowImgSide, n.textHeight) : S.imgBand + n.textHeight));
    if (n.shape === 'diamond') n.measuredHeight = Math.max(2 * (n.textHeight + 2 * S.cardPadV), S.cardWidth * 0.65);
    if (n.shape === 'circle') n.measuredHeight = Math.max(n.measuredHeight, S.cardWidth);
  }
}
export function dbText(x, y, content, size, weight, fill, anchor) {
  const rtl = /[\u0590-\u08ff]/.test(content);
  const el = textEl(x, y, content, size, weight, fill, anchor);
  return rtl ? el.replace('<text ', '<text direction="rtl" unicode-bidi="plaintext" ') : el;
}
export function dbCard(n, S) {
  const isLeadRoot = !n.parentId && n.idx === 0 && n.emphasis !== 'quiet';
  let fill = color(n.fill, S.nodeFill), focal = n.emphasis === 'accent' || (isLeadRoot && S.inp.focalEmphasis === 'first');
  const subtleLead = !focal && isLeadRoot && !n.fill && !S.inp.nodeFill && (S.look === 'minimal' || S.look === 'soft');
  if (!n.fill && !S.inp.nodeFill && S.look === 'flow') fill = dbMix(n.accent, S.nodeFill, isLeadRoot ? 0.82 : 0.9);
  if (!n.fill && !S.inp.nodeFill && S.look === 'signal') fill = dbMix(n.accent, S.nodeFill, 0.86);
  if (!n.fill && !S.inp.nodeFill && S.look === 'garden') fill = dbMix(n.accent, S.nodeFill, 0.87);
  if (!n.fill && !S.inp.nodeFill && S.look === 'story') fill = dbMix(n.accent, S.nodeFill, 0.78);
  if (!n.fill && !S.inp.nodeFill && focal) fill = S.brand.primary;
  const ink = dbInk(fill, S.nodeText, 4.5), detail = dbInk(fill, S.detailColor, 4.5);
  let stroke = color(n.stroke, S.nodeStroke);
  if (subtleLead && !n.stroke && !S.inp.nodeStroke) stroke = S.brand.primary;
  if (S.look === 'orbit' && !n.stroke && !S.inp.nodeStroke) stroke = dbInk(S.brand.bg === 'transparent' ? S.brand.surface : S.brand.bg, n.accent, 3);
  const width = n.strokeWidth > 0 ? n.strokeWidth : (subtleLead ? Math.max(1.75, S.cardBorderWidth) : S.cardBorderWidth);
  const geom = shapeGeom(n.shape, n.x, n.y, n.w, n.h, S, stroke, width);
  const panel = n.shape === 'box' || n.shape === 'rounded';
  const d = panel && ['paper', 'chip', 'pencil', 'leaf'].includes(S.inp.cardMaterial) ? dbFace(n, S, 0) : geom.outline;
  let out = '<g' + dbCardAttrs(n, S) + ' data-diagram-node="' + esc(n.id) + '">';
  if (d) {
    out += dbShadow(d, S.inp.cardDepth, false, S, n);
    if (panel && S.inp.cardShading === 'hatch') {
      let lines = '';
      const r = n.x+n.w, b = n.y+n.h;
      for (let x = n.x+12; x <= r+6; x+=5) lines += 'M'+f2(x-9)+' '+f2(b+8)+'L'+f2(x+2)+' '+f2(b-3);
      for (let y = n.y+6; y <= b; y+=5) lines += 'M'+f2(r-3)+' '+f2(y+10)+'L'+f2(r+7)+' '+f2(y);
      out += dbStroke(lines,stroke,1.55,0.84);
    }
    out += dbSide(d, fill, stroke, width, S);
    out += dbFill(d, fill);
    if (panel) out += dbSurface(n, S, fill, stroke, width);
    if (S.look === 'studio' && !['paper','chip','leaf','pencil'].includes(S.inp.cardMaterial) && S.inp.surfaceHighlight > 0 && (n.shape === 'box' || n.shape === 'rounded' || n.shape === 'pill')) {
      const r = rectRx(n.shape, n.w, n.h, S);
      for (let i = 0; i < 10; i++) {
        const inset = 0.5 + i * 0.45;
        const sheen = roundedRectPath(n.x + inset, n.y + inset, n.w - inset * 2, n.h - inset * 2, Math.max(0, r - inset));
        out += dbFill(sheen, dbMix(fill, '#ffffff', 0.055 * Number(S.inp.surfaceHighlight) * (1 - i / 10)));
      }
    }
    if (width > 0) out += dbStroke(d, stroke, width);
    if ((S.look === 'signal' || S.look === 'orbit') && (n.shape === 'box' || n.shape === 'rounded') && n.h >= 40 && n.w >= 64) {
      const motif = dbInk(fill, n.accent, 3);
      const unit = Math.min(S.cardPadV / 12, n.h / 56, 1.5);
      const cx = n.x + 7 * unit, cy = n.y + n.h / 2;
      if (S.look === 'signal') {
        const length = Math.min(n.h * 0.6, 48 * unit);
        out += dbFill(roundedRectPath(cx - 3 * unit, cy - length / 2, 6 * unit, length, unit), motif);
      } else {
        out += dbFill(circlePath(cx, cy, 4 * unit), motif) + dbFill(circlePath(cx, cy, 2 * unit), fill);
      }
    }
    if (subtleLead && (n.shape === 'rounded' || n.shape === 'box') && n.w > 36) out += dbFill(roundedRectPath(n.x + 14, n.y + 1, Math.max(12, n.w - 28), 3, 1.5), S.brand.primary);
    if (S.look === 'editorial' && !focal && (n.shape === 'rounded' || n.shape === 'box')) out += dbFill(roundedRectPath(n.x + 1, n.y + 13, 3, Math.max(8, n.h - 26), 1.5), n.accent);
  }
  out += geom.decor;
  const imageSide = n.image ? S.rowImgSide : 0;
  const illustration = dbIllustrationWidth(n, S, n.w);
  const available = geom.tb.w - illustration - S.cardPadV * 2 - (imageSide ? imageSide + S.imgGap : 0);
  const textHeight = n.textHeight || 0;
  if (textHeight > geom.tb.h - S.cardPadV || available < 40) note('Some cards need more space for their text. Increase the card width or source box size.');
  const left = S.cardLayout === 'row', tx = left ? geom.tb.x + illustration + S.cardPadV + (imageSide ? imageSide + S.imgGap : 0) : n.x + n.w / 2;
  let ty = geom.tb.y + (geom.tb.h - textHeight) / 2;
  if (n.image) {
    let iw = left ? imageSide : Math.min(S.imgH, n.w - 2 * S.cardPadV), ih = iw;
    if (n._imgAspect > 0) { if (n._imgAspect > 1) ih /= n._imgAspect; else iw *= n._imgAspect; }
    const ix = left ? n.x + S.cardPadV : n.x + (n.w - iw) / 2;
    const iy = left ? n.y + (n.h - ih) / 2 : n.y + S.cardPadV;
    out += '<image href="' + esc(n.image) + '" x="' + f2(ix) + '" y="' + f2(iy) + '" width="' + f2(iw) + '" height="' + f2(ih) + '"/>';
    if (!left) ty = n.y + S.cardPadV + S.imgBand;
  }
  (n.lines || [n.label]).forEach((line, i) => {
    const rtl = /[\u0590-\u08ff]/.test(line), x = left && rtl ? geom.tb.x + geom.tb.w - S.cardPadV : tx;
    out += dbText(x, ty + S.labelSize * 0.82 + i * S.labelLH, line, S.labelSize, S.labelWeight, ink, left ? 'start' : 'middle');
  });
  const detailY = ty + (n.lines || []).length * S.labelLH + 5;
  (n.details || []).forEach((line, i) => {
    const rtl = /[\u0590-\u08ff]/.test(line), x = left && rtl ? geom.tb.x + geom.tb.w - S.cardPadV : tx;
    out += dbText(x, detailY + S.detailSize * 0.82 + i * S.detailLH, line, S.detailSize, 400, detail, left ? 'start' : 'middle');
  });
  return out + '</g>';
}
