// SPDX-License-Identifier: MPL-2.0
const dbOutlineCache = new Map();
export function dbFill(d, fill, opacity) {
  return '<path d="' + esc(d) + '" fill="' + esc(fill) + '"' + (opacity == null ? '' : ' opacity="' + f2(opacity) + '"') + '/>';
}
export function dbObject(d, fill, S, box) {
  let out = dbShadow(d, S.inp.cardDepth, false, S, box) + dbFill(d, fill);
  if (S.cardBorderWidth > 0) out += dbStroke(d, S.nodeStroke, S.cardBorderWidth);
  if (S.look === 'studio' && S.inp.surfaceHighlight > 0 && box && box.w > 14) {
    out += dbStroke('M' + f2(box.x + 6) + ' ' + f2(box.y + 1.5) + 'L' + f2(box.x + box.w - 6) + ' ' + f2(box.y + 1.5), dbMix(fill, '#ffffff', 0.35 * Number(S.inp.surfaceHighlight)), 1);
  }
  return out;
}
export function dbOutline(d, width) {
  const line = /^M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)$/.exec(d);
  if (line) return dbCapsule(Number(line[1]), Number(line[2]), Number(line[3]), Number(line[4]), width);
  const key = width + ':' + d;
  if (dbOutlineCache.has(key)) return dbOutlineCache.get(key);
  if (host.geom?.stroke) {
    const result = host.geom.stroke(d, width, { cap: 'round', join: 'round', tolerance: 0.1, decimals: 2 });
    if (result.ok) {
      if (dbOutlineCache.size > 1200) dbOutlineCache.clear();
      dbOutlineCache.set(key, result.d); return result.d;
    }
  }
  return null;
}
export function dbCapsule(ax, ay, bx, by, width) {
  const length = Math.hypot(bx - ax, by - ay), r = width / 2, k = 0.5522847498 * r;
  if (length < 0.001) return circlePath(ax, ay, r);
  const ux = (bx - ax) / length, uy = (by - ay) / length;
  const p = (x, y) => f2(ax + ux * x - uy * y) + ' ' + f2(ay + uy * x + ux * y);
  return 'M' + p(0,r) + 'L' + p(length,r)
    + 'C' + p(length+k,r) + ' ' + p(length+r,k) + ' ' + p(length+r,0)
    + 'C' + p(length+r,-k) + ' ' + p(length+k,-r) + ' ' + p(length,-r)
    + 'L' + p(0,-r) + 'C' + p(-k,-r) + ' ' + p(-r,-k) + ' ' + p(-r,0)
    + 'C' + p(-r,k) + ' ' + p(-k,r) + ' ' + p(0,r) + 'Z';
}
export function dbStroke(d, col, width, opacity) {
  const outline = dbOutline(d, width);
  if (outline !== null) return dbFill(outline, col, opacity);
  return '<path d="' + esc(d) + '" fill="none" stroke="' + esc(col) + '" stroke-width="' + f2(width) + '" stroke-linecap="round" stroke-linejoin="round"' + (opacity == null ? '' : ' opacity="' + f2(opacity) + '"') + '/>';
}
export function dbShadow(d, amount, line, S, node) {
  amount = clamp(num(amount, 0), 0, 2); if (!amount || !d) return '';
  const token = S.brand.elevation, factor = line ? 0.5 : 1;
  const dx = token ? token.x * factor : 0, dy = token ? token.y * factor : line ? 1.5 : 3;
  let out = '<g transform="translate(' + f2(dx * amount) + ' ' + f2(dy * amount) + ')" aria-hidden="true">';
  const colour = token ? token.colour : '#10191d', layers = 8, blur = token ? token.blur * factor : line ? 3.6 : 7.2;
  for (let i = layers; i > 0; i--) {
    const spread = i / layers * amount * blur / 2, alpha = 0.01 + (layers - i) * 0.002;
    if (node) {
      const expanded = shapeGeom(node.shape, node.x-spread, node.y-spread, node.w+2*spread, node.h+2*spread, Object.assign({},S,{cornerRadius:S.cornerRadius+spread}), colour, 0);
      const custom = ['box','rounded'].includes(node.shape) && ['chip','leaf','pencil','paper'].includes(S.inp.cardMaterial);
      out += dbFill(custom ? dbFace(node,S,-spread) : expanded.outline, colour, alpha);
    } else out += dbStroke(d, colour, Math.max(0.3, spread * 2), alpha);
  }
  out += dbFill(d, colour, line ? 0.04 : 0.05);
  return out + '</g>';
}
export function dbResample(points, maxSegments) {
  if (points.length < 2) return points;
  let total = 0, lengths = [0];
  for (let i = 1; i < points.length; i++) { total += Math.hypot(points[i].x - points[i-1].x, points[i].y - points[i-1].y); lengths.push(total); }
  if (total < 0.01) return points.slice(0, 1);
  let count = Math.min(maxSegments, Math.max(2, Math.ceil(total / 3))), out = [], index = 1;
  for (let j = 0; j <= count; j++) {
    const distance = total * j / count;
    while (index < points.length - 1 && lengths[index] < distance) index++;
    const a = points[index-1], b = points[index], t = (distance - lengths[index-1]) / Math.max(0.001, lengths[index] - lengths[index-1]);
    out.push({ x: lerp(a.x,b.x,t), y: lerp(a.y,b.y,t), distance: distance });
  }
  return out;
}
export function dbRamp(from, to, S) {
  const gradient = S.brand.gradient;
  if (gradient && Array.isArray(gradient.value) && !S.inp.gradientFrom && !S.inp.gradientTo) {
    const stops = gradient.value.map((stop) => ({ color: color(stop.color, ''), position: Number(stop.position) })).filter((s) => s.color && Number.isFinite(s.position));
    stops.sort((a, b) => a.position - b.position);
    if (stops.length > 1) return Array.from({ length: 65 }, (_, i) => {
      const t = i / 64, next = stops.findIndex((s) => s.position >= t);
      if (next === 0) return stops[0].color;
      if (next < 0) return stops[stops.length - 1].color;
      const a = stops[next - 1], b = stops[next];
      return dbMix(a.color, b.color, (t - a.position) / Math.max(0.00001, b.position - a.position));
    });
  }
  if (host.color?.ramp) {
    try { return host.color.ramp([from, to], 65); } catch (_err) { /* use the same bounded fallback below */ }
  }
  return Array.from({ length: 65 }, (_, i) => dbMix(from, to, i / 64));
}
// Resampled points are equally spaced along the route. Draw in the local
// tangent frame so twists, leaves and joints turn with an elbow or curve.
export function dbLineFrame(points, index) {
  const a = points[Math.max(0,index-1)], b = points[Math.min(points.length-1,index+1)], p = points[index];
  const length = Math.hypot(b.x-a.x,b.y-a.y) || 1, ux = (b.x-a.x)/length, uy = (b.y-a.y)/length;
  return (x,y) => f2(p.x+x*ux-y*uy) + ' ' + f2(p.y+x*uy+y*ux);
}
export function dbFibre(points, width, finish, ramp) {
  const last = points.length-1;
  if (last < 2) return '';
  const length = points[last].distance;
  const colour = i => ramp[Math.round(i/last*(ramp.length-1))];
  const dark = dbMix(ramp[0], '#071324', 0.42), light = dbMix(ramp[0], '#ffffff', 0.7);
  let out = '';
  if (finish === 'ink') {
    // A seeded second pass retraces the line, tapering to its actual endpoints.
    const seed = dbHash(JSON.stringify([points[0],points[last]]));
    for (let pass = 0; pass < 2; pass++) {
      let d = '';
      for (let i = 0; i <= last; i++) {
        const noise = ((dbHash(seed + '/' + pass + '/' + i) >> 8) % 1000) / 1000;
        const taper = Math.min(1,i/4,(last-i)/4);
        const drift = (pass ? -2.4 : 1.8) + noise * 1.5 + 1.2*Math.sin(points[i].distance/11 + pass);
        d += (i ? 'L' : 'M') + dbLineFrame(points,i)(0,drift*taper);
      }
      out += dbStroke(d, ramp[pass ? ramp.length-1 : 0], Math.min(1.4,width*0.42), pass ? 0.65 : 0.9);
    }
  } else if (finish === 'rope') {
    const r = width/2 + 1.6;
    const count = Math.min(64,Math.floor(length/Math.max(6,1.7*r)));
    let twists = '', fibres = '';
    for (let j = 0; j < count; j++) {
      const p = dbLineFrame(points,Math.round(last*(j+0.5)/count));
      const strand = dx => 'M'+p(dx-r*0.6,r)+'Q'+p(dx-r*0.65,-r*0.35)+' '+p(dx+r*0.6,-r);
      twists += strand(0);
      fibres += strand(2);
    }
    if (twists) out += dbStroke(twists,dark,1.7) + dbStroke(fibres,light,1.4);
  } else if (finish === 'pipe' && length > 38) {
    const unit = Math.min(1.5, (width + 4)/8), r = width/2+4*unit;
    for (const fraction of length < 84 ? [0.5] : [0.22,0.78]) {
      const i = Math.round(last*fraction), p = dbLineFrame(points,i);
      const strip = (x,w,h,c) => dbFill('M'+p(x,-h)+'L'+p(x+w,-h)+'L'+p(x+w,h)+'L'+p(x,h)+'Z',c);
      out += strip(-4*unit,8*unit,r,dark) + strip(-2.6*unit,5.2*unit,r-1,colour(i)) + strip(-2*unit,2*unit,r-1,light);
    }
  } else if (finish === 'vine') {
    const count = Math.min(18,Math.floor((length-22)/23)), u = Math.min(1.15,0.59+width*0.14);
    for (let j = 1; j <= count; j++) {
      const i = Math.round(last*(length-10)/length*j/(count+1)), p = dbLineFrame(points,i);
      const leaf = (x,y) => p(x*u,y*u*(j%2 ? 1 : -1));
      const face = 'M'+leaf(-4,0)+'Q'+leaf(-6,12)+' '+leaf(10,15)+'Q'+leaf(11,4)+' '+leaf(-4,0)+'Z';
      out += dbFill(face,colour(i));
      out += dbFill('M'+leaf(-4,0)+'Q'+leaf(-6,12)+' '+leaf(10,15)+'Z',light,0.57);
      out += dbStroke('M'+leaf(-5,-1)+'L'+leaf(6,11),light,1.1);
    }
  }
  return out;
}

export function dbPaintRoute(route, col, endCol, width, style, S, gradient) {
  let out = '';
  if (S.inp.lineDepth > 0 && style === 'solid') {
    const amount = clamp(Number(S.inp.lineDepth), 0, 2);
    out += '<g transform="translate(0 ' + f2(amount * 1.5) + ')" aria-hidden="true">';
    for (let i = 4; i > 0; i--) out += dbFill(dbEnvelope(route.points, width + i * amount), '#10191d', 0.025);
    out += '</g>';
  }
  const points = dbResample(route.points, 160), ramp = gradient ? dbRamp(col, endCol, S) : [col];
  const ground = S.brand.bg === 'transparent' ? S.brand.surface : S.brand.bg;
  const casing = gradient && ramp.some((c) => contrastRatio(relLuminance(c), relLuminance(ground)) < 3);
  if (casing && style === 'solid') out += dbStroke(route.d, S.edgeColor, width + 1.25);
  let core = '';
  const finish = style === 'solid' && S.inp.lineFinish;
  if (finish === 'rope') {
    out += dbStroke(route.d, dbMix(col, '#071324', 0.42), width+5);
    out += dbStroke(route.d, dbMix(col, '#ffffff', 0.42), width+3);
  } else if (finish === 'glow') {
    for (let i = 4; i > 0; i--) out += dbStroke(route.d, col, width + i * 4, 0.06 + (4-i)*0.04);
    core = dbStroke(route.d, '#ffffff', width * 0.4, 0.86);
  } else if (finish === 'rails') {
    core = dbStroke(route.d, ground, width * 1.12);
    width *= 2.4;
  } else if (finish === 'pipe') {
    out += dbStroke(route.d, dbMix(col, '#091629', 0.5), width + 4);
    out += dbStroke(route.d, col, width + 2);
    core = dbStroke(route.d, '#ffffff', width * 0.5, 0.6);
  }
  if (['ink','pipe','rope','vine'].includes(finish)) core += dbFibre(points, width, finish, ramp);
  if (S.inp.linkMotion && width > 0 && style === 'solid') {
    core += '<path class="db-pulse" aria-hidden="true" pointer-events="none" fill="none" stroke="' + esc(col)
      + '" opacity="0" stroke-width="' + f2(width + 5) + '" stroke-linecap="round" stroke-dasharray="14 106" d="' + esc(route.d) + '"/>';
  }
  // A uniform ramp needs just one path, even on a long curved route.
  if (style === 'solid' && ramp.every((c) => c === ramp[0])) return out + dbStroke(route.d, ramp[0], width) + core;
  if (style === 'dotted' && points.length > 1) {
    const total = points[points.length - 1].distance, count = Math.min(320, Math.max(1, Math.floor(total / Math.max(3, width * 3))));
    let index = 1;
    for (let i = 0; i <= count; i++) {
      const distance = total * i / count;
      while (index < points.length - 1 && points[index].distance < distance) index++;
      const a = points[index - 1], b = points[index], t = (distance - a.distance) / Math.max(0.001, b.distance - a.distance);
      const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
      if (casing) out += dbFill(circlePath(x, y, width / 2 + 0.625), S.edgeColor);
      out += dbFill(circlePath(x, y, width / 2), ramp[Math.round(i / count * (ramp.length - 1))]);
    }
    return out;
  }
  const paintAt = (i) => ramp[Math.round((i - 0.5) / (points.length - 1) * (ramp.length - 1))];
  const dash = style === 'dotted' ? width * 2.5 : Math.max(8, width * 5);
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i], middle = (a.distance + b.distance) / 2;
    if (style !== 'solid' && Math.floor(middle / dash) % 2) continue;
    const paint = paintAt(i);
    let d = 'M' + f2(a.x) + ' ' + f2(a.y) + 'L' + f2(b.x) + ' ' + f2(b.y);
    // Each video frame visits every path. Join consecutive segments of the same colour.
    while (style === 'solid' && i + 1 < points.length && paintAt(i + 1) === paint) {
      const next = points[++i];
      d += 'L' + f2(next.x) + ' ' + f2(next.y);
    }
    if (casing && style !== 'solid') out += dbStroke(d, S.edgeColor, width + 1.25);
    out += dbStroke(d, paint, width);
  }
  return out + core;
}
export function dbEnvelope(points, width) {
  if (points.length < 2) return '';
  const radius = width / 2, left = [], right = [];
  const p = (x, y) => f2(x) + ' ' + f2(y);
  points.forEach((point, i) => {
    const a = points[Math.max(0, i-1)], b = points[Math.min(points.length-1, i+1)];
    const length = Math.hypot(b.x-a.x,b.y-a.y) || 1, nx = -(b.y-a.y) / length * radius, ny = (b.x-a.x) / length * radius;
    left.push({x:point.x+nx,y:point.y+ny}); right.push({x:point.x-nx,y:point.y-ny});
  });
  let d = 'M' + p(left[0].x,left[0].y);
  left.slice(1).forEach((point) => { d += 'L' + p(point.x,point.y); });
  const cap = (tip, before, from, to) => {
    const length = Math.hypot(tip.x-before.x,tip.y-before.y) || 1, ux = (tip.x-before.x) / length * radius, uy = (tip.y-before.y) / length * radius;
    return 'Q' + p(from.x+ux,from.y+uy) + ' ' + p(tip.x+ux,tip.y+uy) + 'Q' + p(to.x+ux,to.y+uy) + ' ' + p(to.x,to.y);
  };
  const last = points.length-1;
  d += cap(points[last],points[last-1],left[last],right[last]);
  right.slice(0,-1).reverse().forEach((point) => { d += 'L' + p(point.x,point.y); });
  return d + cap(points[0],points[1],right[0],left[0]) + 'Z';
}
export function dbHead(tip, tangent, size, col, kind, width) {
  if (kind === 'none') return '';
  if (kind === 'double') kind = 'open';
  const length = Math.hypot(tangent.x, tangent.y) || 1, ux = tangent.x / length, uy = tangent.y / length;
  if (kind !== 'open') return arrowHead(tip, ux, uy, size, col, kind, width);
  const ax = tip.x - size * ux - size * uy, ay = tip.y - size * uy + size * ux;
  const bx = tip.x - size * ux + size * uy, by = tip.y - size * uy - size * ux;
  return dbStroke('M' + f2(ax) + ' ' + f2(ay) + 'L' + f2(tip.x) + ' ' + f2(tip.y) + 'L' + f2(bx) + ' ' + f2(by), col, width);
}
export function dbRouteHeads(route, edge, col, endCol, width, S) {
  const points = route.points, count = points.length; if (count < 2) return '';
  let kind = edge.head || S.arrowHead || 'open', both = edge.double || kind === 'double';
  const direction = S.inp.directionMarkers || 'infer';
  let end = edge.end == null ? kind !== 'none' : edge.end, start = edge.start == null ? both : edge.start;
  if (direction !== 'infer') { start = direction === 'start' || direction === 'both'; end = direction === 'end' || direction === 'both'; if (kind === 'none') kind = S.arrowHead === 'none' ? 'open' : S.arrowHead; }
  let size = S.inp.arrowHeadSizing === 'custom' ? S.arrowHeadSize : clamp(3.5 * width, 6, 10), out = '';
  if (start) out += dbHead(points[0], { x: points[0].x - points[1].x, y: points[0].y - points[1].y }, size, col, kind, width);
  if (end) out += dbHead(points[count-1], { x: points[count-1].x - points[count-2].x, y: points[count-1].y - points[count-2].y }, size, endCol, kind, width);
  return out;
}
export async function dbEdges(raw, nodeById, layerById, bg, bb, S) {
  let edges = arr(raw), boxes = [], lookup = new Map(), out = '', labels = '', unresolved = 0, labelBoxes = [];
  Object.keys(nodeById).forEach((id) => { const box = anchorOf(id, nodeById, layerById); box.id = id; lookup.set(id, box); boxes.push(box); });
  Object.keys(layerById).forEach((id) => { if (!lookup.has(id)) lookup.set(id, anchorOf(id, nodeById, layerById)); });
  if (edges.length > 900) throw new Error('Use at most 900 connections per diagram.');
  // Match ports to the opposite cards in visual order. Otherwise two thick
  // incoming lines can cross at the last bend simply due to input order.
  function fractions(start, end) {
    const groups = new Map(), result = [];
    const axis = S.routeDirection === 'right' ? 'cy' : 'cx';
    edges.forEach((edge, index) => {
      const id = slug(edge[start]);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push({ index, pos: lookup.get(slug(edge[end]))?.[axis] || 0 });
    });
    groups.forEach((group) => {
      const decorated = S.inp.lineFinish && S.inp.lineFinish !== 'plain';
      if (decorated) group.sort((a,b) => a.pos-b.pos);
      group.forEach(({ index }, i) => {
        result[index] = decorated ? (i+0.5)/group.length : (i+1)/(group.length+1);
      });
    });
    return result;
  }
  const starts = fractions('from','to'), ends = fractions('to','from');
  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i], from = slug(edge.from), to = slug(edge.to), A = lookup.get(from), B = lookup.get(to);
    if (!A || !B) { unresolved++; continue; }
    let mode = edge.route && edge.route !== 'auto' ? edge.route : S.inp.connectionRoute;
    if (!mode || mode === 'auto') mode = S.diagramType === 'mindmap' ? 'curve' : 'elbow';
    const route = dbRoute(A, B, S, boxes, starts[i], ends[i], mode, i % 4, edge._auto);
    const node = nodeById[from], target = nodeById[to];
    const override = S.inp.importColours === 'brand' ? '' : edge.color;
    let col = color(override, color(S.inp.edgeColor, S.inp.connectionPaint === 'branch' ? node?.accent || S.edgeColor : S.edgeColor)), endCol = col;
    const gradient = !override && !S.inp.edgeColor && S.inp.connectionPaint === 'gradient';
    if (gradient) { col = color(S.inp.gradientFrom, node?.accent || S.brand.primary); endCol = color(S.inp.gradientTo, target?.accent || S.brand.secondary); }
    const w = num(edge.width,0) > 0 ? Number(edge.width) : edge._auto ? S.connectorWidth : S.arrowWidth;
    const formWidth = S.inp.connectionForm === 'ribbon' ? Math.max(8, w * 5) : w;
    const style = edge.style || S.arrowStyle;
    const ref = S.sourceInput === 'nodes' ? Number.isInteger(edge._inputIndex) ? 'arrows:' + edge._inputIndex : 'connectionRoute' : S.sourceInput;
    const settings = ref.startsWith('arrows:') ? ['label', 'style', 'color', 'head', 'route'].map((field) => ref + ':' + field).join(' ') : 'connectionRoute directionMarkers connectionPaint connectionForm lineFinish';
    const attrs = dbCanvasAttrs(ref, (node?.label || from) + ' → ' + (target?.label || to), settings);
    out += '<g' + attrs + ' data-diagram-edge="' + esc(from + ':' + to + ':' + i) + '">' + dbPaintRoute(route, col, endCol, formWidth, style, S, gradient);
    out += '<path d="' + esc(route.d) + '" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke" data-export-hide=""/>';
    const headRamp = gradient ? dbRamp(col, endCol, S) : [col, endCol];
    out += dbRouteHeads(route, edge, headRamp[0], headRamp[headRamp.length - 1], w, S) + '</g>';
    route.points.forEach((p) => { const pad = Math.max(14, formWidth, (S.inp.arrowHeadSizing === 'custom' ? S.arrowHeadSize : 10) + w / 2); bb.add(p.x-pad,p.y-pad,pad*2,pad*2); });
    const label = trim(edge.label);
    if (label) {
      let lw = await S.measure(label,12,500) + 14, lh = 26, candidates = dbResample(route.points,16), position = null;
      const endDistance = candidates[candidates.length-1].distance;
      candidates.sort((a,b) => Math.abs(a.distance-endDistance/2)-Math.abs(b.distance-endDistance/2));
      for (const candidate of candidates) {
        for (const dy of [0,-24,24,-44,44]) {
          const rect = { cx: candidate.x, cy: candidate.y+dy, hw: lw/2, hh: lh/2 };
          if (!boxes.concat(labelBoxes).some((b) => Math.abs(b.cx-rect.cx) < b.hw+rect.hw+6 && Math.abs(b.cy-rect.cy) < b.hh+rect.hh+6)) { position=rect; break; }
        }
        if (position) break;
      }
      if (!position) { note('Some connection labels need more space. Increase row spacing.'); position={cx:A.cx,cy:A.cy-A.hh-30,hw:lw/2,hh:lh/2}; }
      labelBoxes.push(position);
      const surface = bg === 'transparent' ? S.brand.surface : bg;
      labels += '<g' + attrs.replace('tabindex="0"', 'tabindex="-1"') + '>' + dbFill(roundedRectPath(position.cx-lw/2,position.cy-lh/2,lw,lh,5),surface);
      labels += dbText(position.cx,position.cy+4,label,12,500,dbInk(surface,S.nodeText,4.5),'middle') + '</g>';
      bb.add(position.cx-lw/2,position.cy-lh/2,lw,lh);
    }
  }
  return { svg:out, labels:labels, unresolved:unresolved, degenerate:0 };
}
export function dbAutoPath(d, S) {
  const points = dbSample(d); if (points.length < 2) return '';
  const straight = points.every((p,i) => !i || p.x === points[i-1].x || p.y === points[i-1].y);
  const path = straight ? dbRounded(points,clamp(num(S.inp.bendRadius,16),0,48)) : d;
  return dbPaintRoute({d:path,points:dbSample(path)},S.edgeColor,S.brand.secondary,S.connectorWidth,'solid',S,!S.inp.edgeColor && S.inp.connectionPaint === 'gradient');
}
