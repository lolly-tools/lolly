// SPDX-License-Identifier: MPL-2.0
// Original vector artwork. All joints and pupil travel are in local SVG coordinates.
const ink = '#202435',
  cream = '#fff3d9',
  white = '#fffdfa',
  pink = '#f29389';
const escapeText = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const group = (t, body, attrs = '') => '<g transform="' + t + '"' + attrs + '>' + body + '</g>';
const move = (x, y, body) => group('translate(' + x + ' ' + y + ')', body);
const turn = (angle, x, y, body) => group('rotate(' + angle + ' ' + x + ' ' + y + ')', body);
const mirror = (body) => group('translate(800 0) scale(-1 1)', body);
const path = (fill, d) => '<path fill="' + fill + '" d="' + d + '"/>';
const line = (color, width, d) =>
  '<path fill="none" stroke="' +
  color +
  '" stroke-width="' +
  width +
  '" stroke-linecap="round" stroke-linejoin="round" d="' +
  d +
  '"/>';
const oval = (x, y, rx, ry, c) =>
  '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '"/>';
const dot = (x, y, r, c) => oval(x, y, r, r, c);
const box = (x, y, w, h, r, c) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"/>';
const both = (a) => a + mirror(a);
const star = (x, y, k, c) =>
  move(x, y, group('scale(' + k + ')', path(c, 'M0-30Q4-4 26 0Q4 3 0 30Q-4 4-26 0Q-4-4 0-30Z')));
const heart = (x, y, k, c) =>
  move(x, y, group('scale(' + k + ')', path(c, 'M0 22C-48-7-14-37 0-16C14-37 48-7 0 22Z')));
const spots = (list, c) => list.map(([x, y, r, h]) => oval(x, y, r, h || r, c)).join('');
const joint = (id, x, y, degrees, body) =>
  turn(degrees, x, y, '<g data-pose-joint="' + id + ' ' + x + ' ' + y + '">' + body + '</g>');
const faces = {
  waving: 'happy',
  'thumbs-up': 'wink',
  cheering: 'joyful',
  thinking: 'curious',
  shrugging: 'sceptical',
  proud: 'happy',
  bowing: 'friendly',
  listening: 'curious',
  jumping: 'laughing',
  celebrating: 'starstruck',
  reading: 'focused',
  laptop: 'focused',
  tea: 'happy',
  phone: 'surprised',
};
const lines = {
  koality: 'Koality assured!',
  koalified: 'Fully koalified!',
  'quoll-tea': 'Quoll-tea time!',
  quollity: 'Top quollity!',
  welcome: 'Welcome aboard!',
  thanks: 'Thank you!',
};
const actions = {
  waving: 'wave',
  cheering: 'celebrate',
  celebrating: 'celebrate',
  jumping: 'bounce',
  bowing: 'nod',
  listening: 'nod',
  thinking: 'look',
  laptop: 'look',
  tea: 'nod',
  phone: 'shake',
  reading: 'look',
};
function animation(v) {
  const mode = v.motion === 'act' ? actions[v.pose] || 'alive' : v.motion;
  const power = v.energy / 60;
  function track(type, frames, origin = '') {
    if (!power || mode === 'still') return '';
    const values = frames.map((n) =>
      type === 'scale'
        ? '1 ' + Math.max(0.04, 1 + n * power)
        : type === 'translate'
          ? '0 ' + n * power
          : n * power + ' ' + origin,
    );
    return (
      '<animateTransform attributeName="transform" type="' +
      type +
      '" values="' +
      values.join(';') +
      '" dur="' +
      v.loop +
      's" begin="-' +
      (v.moment * v.loop) / 100 +
      's" repeatCount="indefinite"/>'
    );
  }
  return {
    mode,
    bob: track(
      'translate',
      mode === 'bounce' || mode === 'celebrate'
        ? [0, -46, 0, -18, 0, 0, 0]
        : mode === 'sleep'
          ? [0, 7, 0]
          : [0, -8, 0, -6, 0],
    ),
    head: track(
      'rotate',
      mode === 'nod'
        ? [0, 10, -4, 9, 0, 0]
        : mode === 'shake' || mode === 'dance'
          ? [0, -9, 9, -9, 9, 0, 0]
          : [0, -3, 0, 3, 0],
      '400 394',
    ),
    arm:
      mode === 'wave' || mode === 'celebrate' || mode === 'dance'
        ? track('rotate', [0, 14, -14, 14, -14, 12, 0, 0, 0], '525 492')
        : '',
    gaze: mode === 'look' ? track('rotate', [0, -20, -20, 22, 22, 0], '0 32') : '',
    mouth: mode === 'talk' || mode === 'laugh' ? track('scale', [0, -0.65, 0.22, -0.5, 0.15, -0.7, 0, 0]) : '',
    blink: track('scale', [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      -Math.min(0.98, 0.98 / power),
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]),
  };
}
function ears(q, c) {
  if (q)
    return both(
      path(c.dark, 'M229 287C155 211 178 85 241 79C293 74 335 139 335 201Z') +
        path(c.fur, 'M231 247C188 180 196 102 243 95C274 91 312 135 323 180Z') +
        path('#ed9983', 'M234 226C202 155 228 94 261 131Q283 153 292 199Z') +
        path('#ba5c53', 'M235 196Q221 139 251 140Q233 156 258 182Z'),
    );
  return both(
    path(
      c.dark,
      'M258 328C166 377 83 300 112 224L90 239Q100 194 132 176L108 174C130 139 157 131 179 127L158 111Q206 102 232 119C305 116 343 207 311 266Z',
    ) +
      path(
        c.fur,
        'M264 299C193 359 103 301 129 229L109 233Q119 202 157 180L133 173Q156 149 205 144L186 126C283 117 327 229 264 299Z',
      ) +
      path(c.light, 'M132 204Q155 158 222 151L203 137Q260 138 281 181Q198 162 132 204Z') +
      oval(214, 235, 69, 72, '#ecaea6') +
      path('#d98983', 'M164 244Q169 181 227 183Q192 200 189 234L200 228Q188 257 201 277Q173 270 164 244Z') +
      path(cream, 'M260 211Q248 217 236 234L237 215Q207 238 213 270L199 258Q205 300 247 310Z'),
  );
}
function eye(v, c, f, x, left, m) {
  const closed = f === 'asleep' || f === 'joyful' || (f === 'wink' && left) || v.blink === 100;
  const worry = f === 'worried' || f === 'sad';
  const eyebrow = turn(
    worry ? (left ? -23 : 23) : f === 'focused' ? (left ? 18 : -18) : f === 'curious' && left ? -21 : 0,
    0,
    -53,
    line(c.dark, 10, 'M-19-53Q-4-65 18-56'),
  );
  if (closed)
    return move(x, 292, eyebrow + line(ink, 12, f === 'asleep' ? 'M-26 0Q0 24 26 0' : 'M-26 6Q0-23 26 6'));
  const look =
    v.look === 'pose'
      ? v.pose === 'thinking'
        ? 'up'
        : ['reading', 'laptop'].includes(v.pose)
          ? 'down'
          : 'ahead'
      : v.look;
  const dx = (v.flip ? -1 : 1) * (v.eyeX * 0.19 + (look === 'left' ? -14 : look === 'right' ? 14 : 0));
  const dy = v.eyeY * 0.21 + (look === 'up' ? -14 : look === 'down' ? 14 : 0);
  const r = Math.max(1, Math.hypot(dx / 19, dy / 21));
  const pupil =
    f === 'loving'
      ? heart(0, 0, 0.91, '#d94768')
      : f === 'starstruck'
        ? star(0, 0, 0.95, '#e88c1e')
        : dot(0, 0, 21, ink) + dot(-7, -8, 7, white) + dot(8, 5, 3, white);
  const size = f === 'surprised' ? 1.13 : 1;
  const squash = (f === 'sleepy' || (f === 'sceptical' && !left) ? 0.5 : 1) * Math.max(0.05, 1 - v.blink / 100);
  const iris = move(dx / r, dy / r, '<g>' + m.gaze + '<g data-pose-pupil="">' + pupil + '</g></g>');
  const id = left ? 'fauna-eye-l' : 'fauna-eye-r';
  const inside =
    oval(0, 0, 38, 43, white) +
    '<clipPath id="' +
    id +
    '">' +
    oval(0, 0, 38, 43, white) +
    '</clipPath><g clip-path="url(#' +
    id +
    ')">' +
    iris +
    '</g>';
  return move(
    x,
    292,
    eyebrow +
      group(
        'scale(' + size + ' ' + size * squash + ')',
        '<g>' + m.blink + inside + '</g>',
        ' data-pose-gaze="eyeX eyeY ' + (v.flip ? -19 : 19) + ' 21"',
      ),
  );
}
function face(v, c, f, m) {
  const q = v.animal === 'quoll';
  const skull = q
    ? 'M400 128Q535 115 575 256Q583 296 608 319L584 318L601 344Q562 349 531 380Q458 452 400 446Q338 451 269 380Q237 352 199 344L216 318L192 319Q215 298 225 256Q265 116 400 128Z'
    : 'M400 128C521 128 558 189 578 261C593 316 614 364 556 408C491 457 308 457 244 408C186 364 207 316 222 261C242 189 279 128 400 128Z';
  let a = ears(q, c) + move(0, 12, path(c.dark, skull)) + path(c.fur, skull);
  a += path(
    c.light,
    'M250 230Q280 149 365 137L338 125Q365 117 395 125L380 101Q432 110 447 133Q508 149 531 192Q481 156 409 162Q305 166 250 230Z',
  );
  if (q) {
    a += both(
      path(c.dark, 'M238 285Q243 211 302 197L277 215Q354 190 370 282Q333 328 263 330Z') +
        path(cream, 'M211 333Q277 353 313 307Q356 287 374 265L401 283V430Q343 432 280 371Z') +
        spots(
          [
            [264, 201, 10],
            [295, 179, 13, 10],
            [336, 188, 11, 14],
            [374, 169, 8],
            [236, 306, 8],
          ],
          cream,
        ),
    );
    a += path(cream, 'M374 301L400 212L426 301L448 349H352Z');
  } else a += both(path(c.light, 'M223 316Q231 382 279 395Q250 400 228 376Q213 357 223 316Z'));
  a += both(oval(284, 350, 29, 13, q ? '#eba687' : '#efa7a2'));
  a += oval(400, 368, q ? 84 : 78, 62, q ? white : cream);
  const mouth =
    f === 'sad' || f === 'worried'
      ? line(ink, 7, 'M-20 14Q0-1 20 14')
      : f === 'surprised'
        ? oval(0, 7, 12, 15, ink)
        : ['laughing', 'joyful', 'happy', 'starstruck'].includes(f) || m.mode === 'talk' || m.mode === 'laugh'
          ? path(ink, 'M-27 0Q0 9 27 0Q21 30 0 30Q-21 30-27 0Z') + path(pink, 'M-15 20Q0 10 15 20Q0 35-15 20Z')
          : line(ink, 7, 'M-20 3Q0 20 20 3');
  a += move(400, 376, '<g>' + m.mouth + mouth + '</g>');
  a += eye(v, c, f, q ? 316 : 310, true, m) + eye(v, c, f, q ? 484 : 490, false, m);
  a += q
    ? path(ink, 'M365 337C363 314 437 314 435 337Q432 356 400 368Q368 357 365 337Z') +
      oval(391, 333, 12, 5, '#70606a') +
      both(
        spots(
          [
            [339, 354, 3],
            [351, 366, 3],
            [331, 368, 3],
          ],
          c.dark,
        ),
      )
    : path(ink, 'M400 260C438 260 451 309 446 341Q444 367 400 368Q356 367 354 341C349 309 362 260 400 260Z') +
      path('#505264', 'M367 314Q371 269 401 271Q417 272 421 285Q383 276 367 314Z') +
      both(oval(377, 349, 8, 5, '#101424'));
  return a;
}
function outfit(v, c) {
  if (v.wear === 'cap')
    return turn(
      -10,
      400,
      174,
      path(c.brand, 'M275 174Q286 66 400 70Q514 66 525 174Z') +
        dot(400, 72, 12, c.contrast) +
        path(c.shade, 'M277 174Q324 136 449 144Q521 147 565 184Q531 207 478 185Q372 154 277 174Z') +
        star(399, 110, 1, c.contrast),
    );
  if (v.wear === 'party-hat')
    return turn(
      -12,
      400,
      156,
      path(c.brand, 'M334 161L400 19L466 161Q400 144 334 161Z') +
        path(c.contrast, 'M360 105L436 96L445 116L350 127ZM383 56L414 49L424 71L373 77Z') +
        dot(400, 23, 19, pink),
    );
  if (v.wear !== 'glasses' && v.wear !== 'sunglasses') return '';
  const lens = v.wear === 'glasses' ? 'none' : ink;
  return (
    line(c.brand, 16, 'M222 266H248M376 278Q400 259 424 278M552 266H578') +
    both(
      '<path fill="' +
        lens +
        '" stroke="' +
        c.brand +
        '" stroke-width="15" d="M248 254Q306 239 370 251Q386 257 370 306Q363 343 310 342Q259 340 248 307Q232 256 248 254Z"/>',
    ) +
    (lens === ink ? line('#878da0', 10, 'M266 293L291 265M284 309L317 270M449 294L473 268M466 311L499 273') : '')
  );
}
function body(v, c) {
  const q = v.animal === 'quoll',
    sitting = v.pose === 'seated' || v.pose === 'laptop';
  const legs = both(
    turn(
      v.pose === 'jumping' ? 22 : 0,
      330,
      626,
      box(281, 570, 103, 139, 47, c.dark) +
        oval(322, 704, 66, 38, c.dark) +
        oval(319, 694, 61, 32, c.fur) +
        line(c.dark, 5, 'M281 710Q278 697 285 691M300 714Q296 702 302 695'),
    ),
  );
  let a = sitting ? '' : legs;
  a += path(c.dark, 'M309 405Q246 446 238 593Q242 693 400 695Q558 693 562 593Q554 446 491 405Z');
  a += path(c.fur, 'M312 404Q248 472 252 577Q251 666 400 673Q549 666 548 577Q552 472 488 404Z');
  a += path(cream, 'M345 451Q305 478 293 571C281 687 519 687 507 571Q495 478 455 451L400 472Z');
  a += path('#ead7bc', 'M310 596Q414 679 496 573Q501 647 409 649Q337 650 310 596Z');
  if (q)
    a += both(
      spots(
        [
          [282, 530, 13, 16],
          [270, 566, 8, 11],
          [275, 606, 10, 7],
          [307, 480, 8],
        ],
        cream,
      ),
    );
  if (sitting)
    a += both(
      turn(
        -24,
        282,
        662,
        oval(282, 662, 66, 81, c.dark) +
          oval(282, 655, 60, 75, c.fur) +
          oval(282, 678, 35, 26, pink) +
          spots(
            [
              [255, 628, 11],
              [282, 616, 12],
              [309, 628, 11],
            ],
            pink,
          ),
      ),
    );
  if (v.wear === 'scarf')
    a +=
      turn(19, 447, 490, box(433, 435, 65, 144, 12, c.shade) + box(433, 555, 65, 9, 2, c.contrast)) +
      path(c.brand, 'M258 410Q400 451 542 410L524 466Q400 519 276 466Z') +
      line(c.contrast, 10, 'M284 448Q401 487 517 448');
  if (v.wear === 'bow-tie')
    a += both(path(c.brand, 'M402 469Q295 388 330 514Q350 523 402 478Z')) + dot(400, 470, 23, c.shade);
  return a;
}
function tail(c) {
  return joint(
    'tail',
    504,
    601,
    c.tail,
    line(c.dark, 90, 'M505 605C685 774 800 477 638 478') +
      line(c.fur, 72, 'M510 599C675 752 787 486 638 479') +
      spots(
        [
          [581, 631, 11],
          [618, 628, 16],
          [664, 616, 10],
          [690, 567, 15],
          [683, 519, 10],
          [647, 487, 13],
        ],
        cream,
      ),
  );
}
function held(prop, c) {
  if (prop === 'phone')
    return turn(
      -12,
      0,
      0,
      box(-46, -145, 92, 171, 17, ink) +
        box(-40, -139, 80, 159, 13, c.brand) +
        box(-32, -130, 42, 41, 10, c.shade) +
        spots(
          [
            [-21, -118, 7],
            [0, -107, 7],
          ],
          ink,
        ) +
        star(0, -59, 0.65, c.contrast),
    );
  if (prop === 'tea')
    return move(
      0,
      -43,
      line(c.brand, 19, 'M-42-15C-116-46-116 39-43 23') +
        path(c.brand, 'M-60-43H60Q63 49 0 49Q-63 49-60-43Z') +
        oval(0, -42, 60, 13, c.contrast) +
        oval(0, -41, 52, 9, '#81432b') +
        heart(0, 1, 0.73, c.contrast) +
        line(c.shade, 6, 'M-17-73C-43-96-4-108-19-124M15-78C1-98 30-101 20-121'),
    );
  if (prop === 'lollipop')
    return turn(
      -15,
      0,
      0,
      line(ink, 19, 'M0 31V-147') +
        line(cream, 11, 'M0 28V-147') +
        dot(0, -151, 79, c.shade) +
        dot(0, -157, 76, c.brand) +
        line(c.contrast, 15, 'M-9-154C-18-184 42-168 21-137C-7-100-70-147-31-190C18-241 85-163 42-114Q23-95-9-94') +
        line(white, 7, 'M-59-170Q-54-197-29-211'),
    );
  return '';
}
function arm(v, c, left, prop, m) {
  const occupied = left && ['tea', 'lollipop', 'phone'].includes(prop);
  const type = occupied
    ? 'hold'
    : ['laptop', 'sign', 'book'].includes(prop)
      ? 'rest'
      : ({
          waving: ['rest', 'wave'],
          'thumbs-up': ['rest', 'thumb'],
          welcoming: ['out', 'out'],
          pointing: ['rest', 'point'],
          cheering: ['wave', 'wave'],
          thinking: ['rest', 'chin'],
          shrugging: ['up', 'up'],
          proud: ['hip', 'hip'],
          bowing: ['rest', 'chest'],
          listening: ['rest', 'listen'],
          jumping: ['out', 'wave'],
          celebrating: ['wave', 'wave'],
        }[v.pose] || [])[left ? 0 : 1] || 'rest';
  const [x, y, bx, by] = {
    rest: [531, 608, 582, 547],
    wave: [665, 378, 646, 536],
    thumb: [637, 466, 595, 559],
    out: [673, 485, 599, 530],
    point: [663, 473, 610, 481],
    hold: [640, 539, 567, 581],
    chin: [454, 412, 596, 573],
    up: [657, 441, 600, 543],
    hip: [504, 568, 643, 527],
    chest: [403, 502, 536, 567],
    listen: [586, 341, 639, 518],
  }[type];
  const d = 'M525 492Q' + bx + ' ' + by + ' ' + x + ' ' + y;
  let palm = oval(0, 0, 49, 48, c.fur) + oval(0, 10, 45, 38, c.fur);
  if (type === 'wave' || type === 'out' || type === 'up') {
    palm = turn(
      type === 'wave' ? 11 : 30,
      0,
      0,
      box(-46, -58, 92, 107, 41, c.fur) +
        line(c.fur, 30, 'M-30-33V-69M0-36V-82M30-32V-64M-29 4L-59-25') +
        oval(0, 2, 25, 23, pink) +
        spots(
          [
            [-30, -62, 8],
            [0, -74, 8],
            [30, -58, 8],
          ],
          pink,
        ),
    );
  } else if (type === 'thumb' || type === 'point') {
    palm +=
      line(c.fur, 38, type === 'thumb' ? 'M-17-15Q5-53-8-79' : 'M21-20L86-24') +
      line(c.dark, 5, 'M23-17L45-15M24 3L45 5');
  } else palm += line(c.dark, 5, 'M-12 27Q-11 35-16 41M8 29Q11 35 9 42');
  let art =
    move(0, 8, line(c.dark, 89, d)) +
    line(c.fur, 86, d) +
    line(c.light, 13, 'M533 470Q' + bx + ' ' + (by - 24) + ' ' + x + ' ' + (y - 20));
  if (c.q)
    art += spots(
      [
        [(525 + 2 * bx + x) / 4, (492 + 2 * by + y) / 4, 13],
        [549, 492, 8],
      ],
      cream,
    );
  art += move(
    x,
    y,
    occupied
      ? mirror(move(800, 0, held(prop, c))) +
          box(-42, -5, 74, 49, 21, c.fur) +
          line(c.dark, 5, 'M-32 13H-10M-32 26H-13')
      : palm,
  );
  if (left) art = mirror(art);
  else art = '<g>' + m.arm + art + '</g>';
  return joint(
    left ? 'armNearAngle' : 'armFarAngle',
    left ? 275 : 525,
    492,
    left ? v.armNearAngle : v.armFarAngle,
    art,
  );
}
function front(prop, c) {
  let a = '';
  if (prop === 'laptop')
    a =
      path(c.shade, 'M209 510H591L561 694H239Z') +
      path(c.brand, 'M221 517H579L550 687H250Z') +
      box(207, 687, 386, 19, 9, c.shade) +
      star(400, 600, 1.15, c.contrast);
  if (prop === 'book')
    a = both(
      path(c.brand, 'M400 555L246 496V655L400 704Z') +
        path(cream, 'M396 544Q334 503 264 492V640Q328 646 396 685Z') +
        line(c.shade, 5, 'M290 543L364 567M290 568L364 592M290 593L335 608'),
    );
  if (prop === 'sign')
    a =
      box(196, 489, 408, 163, 24, c.shade) +
      box(196, 478, 408, 163, 24, c.brand) +
      heart(400, 561, 2.3, c.contrast);
  if (a) a += both(oval(218, 598, 38, 45, c.fur) + line(c.dark, 5, 'M225 586L249 584M226 605L249 604'));
  return a;
}
function decorate(v, c) {
  if (v.accent === 'hearts')
    return heart(127, 101, 1.24, pink) + heart(677, 152, 1.44, pink) + heart(728, 107, 0.64, c.brand);
  if (v.accent === 'stars')
    return star(148, 99, 1.23, c.brand) + star(707, 178, 0.98, c.brand) + star(658, 107, 0.65, pink);
  if (v.accent === 'idea')
    return turn(
      24,
      648,
      102,
      dot(648, 95, 46, '#ffcb57') +
        box(629, 130, 38, 29, 9, c.shade) +
        line(ink, 6, 'M641 130L631 93L648 105L665 93L655 130M640 166H656M648 12V28M581 30L600 47M696 47L715 30'),
    );
  if (v.accent === 'confetti')
    return Array.from({ length: 20 }, (_, i) => {
      const x = i < 10 ? 39 + ((i * 37) % 92) : 670 + ((i * 53) % 93),
        y = 44 + ((i * 123) % 368);
      return turn(i * 57, x, y, box(x, y, 12, 25, 4, [c.brand, '#ffbc4d', pink, '#38b5ae'][i % 4]));
    }).join('');
  return '';
}
function caption(words, v, c) {
  const rows = [];
  let row = '';
  for (const word of words.split(/\s+/)) {
    const next = row ? row + ' ' + word : word;
    if (row && Array.from(next).length > 28) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  rows.push(row);
  // Leave extra space for wide Latin capitals and full-width scripts.
  const length = Math.max(
    ...rows.map((s) =>
      Array.from(s).reduce((n, ch) => n + (/[MW@]|[^\x00-\xff]/u.test(ch) ? 1.6 : /[A-Z]/.test(ch) ? 1.12 : 1), 0),
    ),
  );
  const size = Math.min(52, Math.floor(115 / rows.length), Math.floor(926 / length));
  const w = Math.min(754, Math.max(210, length * size * 0.72 + 84)),
    h = rows.length * size * 1.14 + 40;
  const bottom = 20 + h;
  let a = box(400 - w / 2, 20, w, h, v.bubble === 'shout' ? 13 : 42, c.brand);
  a +=
    v.bubble === 'thought'
      ? dot(305, bottom + 12, 12, c.brand) + dot(333, bottom + 33, 7, c.brand)
      : path(c.brand, 'M325 ' + (bottom - 5) + 'l52 0 -62 38Z');
  a += rows
    .map(
      (s, i) =>
        '<text x="400" y="' +
        (40 + size * (0.88 + 1.14 * i)) +
        '" text-anchor="middle" fill="' +
        c.contrast +
        '" font-family="Outfit, sans-serif" font-size="' +
        size +
        '" font-weight="700">' +
        escapeText(s) +
        '</text>',
    )
    .join('');
  return { art: a, bottom };
}
async function colour(key, fallback) {
  try {
    const tokens = host.tokens;
    const value = tokens && (await tokens.resolve('{color.semantic.' + key + '}'));
    if (typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)) return value;
  } catch {
    /* A standalone tool also works without a token set. */
  }
  return fallback;
}
let duration = 4;
async function draw(ctx) {
  const v = Object.fromEntries(ctx.model.map((i) => [i.id, i.value]));
  const [brand, contrast, surface, shade] = await Promise.all([
    colour('primary', '#be146d'),
    colour('on-primary', white),
    colour('surface', '#fff7ea'),
    colour('text', ink),
  ]);
  const q = v.animal === 'quoll';
  const c = {
    q,
    brand,
    contrast,
    surface,
    shade,
    tail: v.tail,
    fur: q ? '#bf693f' : '#98adbe',
    dark: q ? '#843e30' : '#576881',
    light: q ? '#ec985e' : '#c6dae3',
  };
  const f = v.expression === 'pose' ? faces[v.pose] || 'friendly' : v.expression;
  const prop =
    v.prop === 'pose'
      ? { reading: 'book', tea: 'tea', laptop: 'laptop', phone: 'phone' }[v.pose] || 'none'
      : v.prop;
  const words = v.say.trim() || lines[v.pun] || '';
  const m = animation(v);
  const nod = { bowing: 14, listening: -9, thinking: 7, celebrating: 8 }[v.pose] || 0;
  let figure = (q ? tail(c) : '') + body(v, c);
  figure += joint(
    'headTilt',
    400,
    394,
    v.headTilt + nod,
    '<g>' + m.head + face(v, c, f, m) + outfit(v, c) + '</g>',
  );
  figure += arm(v, c, true, prop, m) + arm(v, c, false, prop, m) + front(prop, c);
  figure = turn(v.lean, 400, 448, figure);
  if (v.flip) figure = mirror(figure);
  const full = v.framing === 'full';
  const bounce = m.mode === 'bounce' || m.mode === 'celebrate';
  const room = v.wear === 'party-hat' && bounce ? 0.78 : v.wear === 'party-hat' || bounce ? 0.87 : 0.96;
  const scale = full ? room : v.framing === 'portrait' ? 1.24 : 1.12;
  const top = v.framing === 'peek' ? 375 : full ? 395 - 400 * scale : -44;
  const ground =
    v.shadow && full && v.pose !== 'jumping' ? '<g opacity=".16">' + oval(400, 741, 189, 26, ink) + '</g>' : '';
  let art = group(
    'translate(' + (400 - 400 * scale) + ' ' + top + ') scale(' + scale + ')',
    ground + decorate(v, c) + '<g>' + m.bob + figure + '</g>',
  );
  if (words) {
    const bubble = caption(words, v, c);
    const y = bubble.bottom + 32;
    const size = (800 - y) / 800;
    art = group('translate(' + (400 - 400 * size) + ' ' + y + ') scale(' + size + ')', art) + bubble.art;
  }
  const bg = { surface, night: ink, brand, tint: surface }[v.backdropStyle];
  const back =
    (bg ? box(0, 0, 800, 800, 0, bg) : '') +
    (v.backdropStyle === 'tint' ? '<g opacity=".16">' + box(0, 0, 800, 800, 0, brand) + '</g>' : '');
  const title = escapeText((q ? 'Spotted quoll' : 'Koala') + ', ' + v.pose + (words ? ' - ' + words : ''));
  duration = v.loop;
  return {
    drawing:
      '<svg xmlns="http://www.w3.org/2000/svg" data-pose-rig="" viewBox="0 0 800 800" width="100%" height="100%" role="img"><title>' +
      title +
      '</title>' +
      back +
      art +
      '</svg>',
  };
}
function onInit(ctx) {
  return draw(ctx);
}
function onInput(ctx) {
  return draw(ctx);
}
function beforeExport(ctx) {
  if (!ctx.opts.thumbnail && !ctx.opts.durationUserSet) ctx.opts.duration = duration;
}
