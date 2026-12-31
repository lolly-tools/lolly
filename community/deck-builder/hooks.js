/**
 * Slides - hooks.
 *
 * Each slide (a Lolly "blocks" item) is one absolutely-positioned, full-frame
 * [data-pdf-page] layer. The slides share ONE timeline: a later slide animates IN
 * over the one before it (a cover transition - no blank gaps), and the last one
 * rests as the end card. The hook generates the per-slide @keyframes + the
 * animation bindings as a <style> string ({{{animCss}}}) inside the template,
 * because the timeline depends on the slide count.
 *
 * The deck is ONE DOM shape serving two contradictory export families, reconciled
 * by a class swap in beforeExport (the digi-ad idiom):
 *
 *   pdf / pptx  →  .sl-static - every stacked slide opaque and motionless. Both
 *       walkers measure a page against its OWN rect and descend only its OWN
 *       subtree, so overlapping siblings can't contaminate a page; but a slide left
 *       hidden is DROPPED, and pptx still emits it - blank. So: all of them, shown.
 *   gif / mp4 / webm / webp-anim  →  .sl-anim - the deck plays, and the clip is timed off the
 *       authored timeline (see beforeExport).
 *
 * All motion is the parent's own CSS: the export bridge freezes every <video> to a
 * still for the whole capture, and a gif/Lottie in an <img> exports as a still, so
 * a composed child NEVER animates inside the deck's clip.
 *
 * NO MOTION is client-side JS - the animation is pure CSS, identical across the live
 * preview and frame-by-frame capture. Only two things are imperative, and neither
 * touches the timeline: the export frame clock (registered ONLY for the duration of a
 * motion export - see armFrameClock), and the template's TEXT-FIT pass, which is the
 * one job CSS genuinely cannot do (it has to measure laid-out text to know whether it
 * overflowed). The fit pass writes ONE unitless --fit multiplier per fit root, so what
 * it produces is still a scale-invariant ratio the CSS applies - see template.html.
 */

var MAX_SLIDES = 40;   // soft cap - each slide is a layer + a keyframe block
var MAX_BOXES = 120;   // per freeform slide - bounds the DOM a single slide can add
// The freeform box coordinate space: px on the tool's NATIVE render canvas. This is
// the exact canvas the on-slide overlay (deck-editor.ts) manipulates -
// manifest.render.width × render.height = 1920 × 1920 - so a box authored at (x,y)
// with size (w,h) in that space renders here at the SAME fraction of the slide. The
// two must stay in lock-step; the overlay divides by these same numbers.
var NATIVE_W = 1920;
var NATIVE_H = 1920;
var GIF_FPS = 15;      // the gif encoder's own fixed rate - it ignores opts.fps
var MAX_FRAMES = 595;  // the bridge truncates past 600 frames with only a warning
// How long opacity takes to arrive WHEN A TRANSFORM IS CARRYING THE ENTRANCE
// (slide/zoom). Kept short ON PURPOSE: a long opacity ramp leaves many muddy
// semi-transparent frames in gif/video exports, while translate/scale can take their
// time because they don't blend pixels. A plain fade has no transform, so opacity IS
// the transition and takes the whole length instead - see the split keyframes in
// buildAnimCss.
var OPACITY_SEC = 0.13;

// Layout value → the slot sub-fields it renders, in order.
// === lolly:shared slide-composition - generated from community/_shared/slide-composition.js; edit there and run pnpm run sync:shared ===
"use strict";var LollySlideComposition=(()=>{var C=Object.defineProperty;var _=Object.getOwnPropertyDescriptor;var A=Object.getOwnPropertyNames;var D=Object.prototype.hasOwnProperty;var I=(n,e)=>{for(var r in e)C(n,r,{get:e[r],enumerable:!0})},L=(n,e,r,l)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of A(e))!D.call(n,i)&&i!==r&&C(n,i,{get:()=>e[i],enumerable:!(l=_(e,i))||l.enumerable});return n};var N=n=>L(C({},"__esModule",{value:!0}),n);var Y={};I(Y,{composeSlideMarkdown:()=>X,parseSlideMarkdown:()=>q,slideCompositions:()=>O,slideGridCells:()=>B});function B(n,e,r){n=Math.max(1,Math.min(12,Math.round(n)||1)),e=Math.max(1,Math.min(n,4,Math.round(e)||1));let l=Math.ceil(n/e),i=Math.min(.025,r.w/e*.08),c=.025,o=(r.w-i*(e-1))/e,h=(r.h-c*(l-1))/l;return Array.from({length:n},(x,d)=>{let m=Math.floor(d/e),g=Math.min(e,n-m*e);return{x:r.x+(d%e+(e-g)/2)*(o+i),y:r.y+m*(h+c),w:o,h}})}function Q(n){let e="",r=0;return String(n).replace(/\r\n?/g,`
`).split(`
`).map(l=>{let i=/^\s{0,3}(`{3,}|~{3,})/.exec(l)?.[1],c=!e&&!i;return i&&!e?(e=i[0],r=i.length):i&&i[0]===e&&i.length>=r&&(e=""),{raw:l,structural:c}})}function W(n,e){let r=n[0].replace(/^\s*(?:[-+*]|\d+[.)])\s+/,""),l=/^\*\*([^*]+)\*\*\s*[:–-]?\s*(.*)$/.exec(r),i=/^\s*(?:[-+*]|\d+[.)])\s+/.exec(n[0])[0].length,c=n.slice(1).map(o=>o.startsWith(" ".repeat(i))?o.slice(i):o).join(`
`);return{heading:l?.[1]??"",body:[l?l[2]:r,c].filter(Boolean).join(`
`).trim(),...e?{ordinal:e}:{}}}function q(n){let e=Q(n),r="",l=e.findIndex(t=>t.raw.trim());if(l>=0&&e[l].structural){let t=/^#{1,3}\s+(.*)$/.exec(e[l].raw);t&&(r=t[1],e.splice(l,1))}let i=e.flatMap((t,a)=>t.structural&&/^#{2,3}\s+/.test(t.raw)?[{i:a,level:/^#+/.exec(t.raw)[0].length}]:[]),c=Math.min(...i.map(t=>t.level)),o=i.filter(t=>t.level===c).map(t=>t.i);if(o.length>=2){let t=o.map((a,p)=>({heading:e[a].raw.replace(/^#{2,3}\s+/,""),body:e.slice(a+1,o[p+1]??e.length).map(s=>s.raw).join(`
`).trim()}));return{title:r,intro:e.slice(0,o[0]).map(a=>a.raw).join(`
`).trim(),groups:t,ordered:!1}}let h=e.flatMap((t,a)=>{let p=t.structural&&/^([ \t]*)(?:[-+*]|\d+[.)])\s+/.exec(t.raw);return p?[{i:a,indent:p[1].replace(/\t/g,"  ").length}]:[]}),x=Math.min(...h.map(t=>t.indent)),d=h.filter(t=>t.indent===x).map(t=>t.i),m=e.some(t=>!t.structural&&t.raw.trim()||/^\s*\|/.test(t.raw));if(d.length>=2&&!m&&!o.length){let t=d.every(a=>/^\d+[.)]/.test(e[a].raw.trimStart()));return{title:r,intro:e.slice(0,d[0]).map(a=>a.raw).join(`
`).trim(),ordered:t,groups:d.map((a,p)=>W(e.slice(a,d[p+1]??e.length).map(s=>s.raw),t?/^\d+/.exec(e[a].raw.trimStart())[0]:void 0))}}let g=e.map(t=>t.raw).join(`
`).trim();return{title:r,intro:"",groups:g?[{heading:"",body:g}]:[],ordered:!1}}function k(n){return n.replace(/[*#`_]/g,"").length}function O(n,e={}){let r=e.master,l=e.aspect&&e.aspect>0?e.aspect:16/9,i=r?.archetypes.find(s=>s.id==="content"),c=i?.placeholders.find(s=>s.role==="title")?.box??{x:.055,y:.055,w:.89,h:.13},o={...i?.placeholders.find(s=>s.role==="body")?.box??{x:.055,y:.23,w:.89,h:.61}},h=r?.size.height||720,x=(r?.typeScale.body||26)/h,d=(r?.typeScale.title||42)/h,m=n.intro?Math.min(.17,.055+k(n.intro)/(l*1300)):0,g={x:o.x,y:o.y,w:o.w,h:m};o.y+=m,o.h-=m;let t=n.groups.length;if(t<2||t>12){let s=t===1&&/^>/.test(n.groups[0].body);return[{id:s?"flow-quote":"flow-text",name:s?"Quote":"Title and text",kind:s?"quote":"text",columns:1,cells:[o],fontSize:x,titleSize:d,titleBox:c,introBox:g,warning:t>12?"Split this content across slides for readable text.":""}]}let a=t===2||t===4?2:t<=9?3:4,p=[];for(let s of[1,2,3,4])if(!(s>t||Math.ceil(t/s)>4))for(let u of n.ordered?["steps","columns"]:["cards","columns"]){let w=B(t,s,o),S=t<=3&&n.groups.every(f=>!f.heading&&f.body.length<120)?Math.min(d*.8,x*1.3):x*(t>=9?.85:1),M=0,b=0;for(let f=0;f<t;f++){let y=n.groups[f],z=w[f],T=(z.w-(u==="cards"?.03:.012))*l,j=Math.max(8,T/(S*.5)),G=(y.body.split(`
`).reduce((H,V)=>H+Math.max(1,Math.ceil(k(V)/j)),0)+(y.heading?Math.ceil(k(y.heading)/j)*1.35+.6:0)+(u==="steps"?1.6:0))*S*1.3;b=Math.max(b,G),M+=Math.max(0,G/(z.h-.04)-1)}let $=Math.ceil(t/s),v=Math.min(o.h,Math.max(.26,b+.055)*$+.025*($-1));w=B(t,s,{...o,y:o.y+(o.h-v)*.4,h:v}),p.push({plan:{id:`flow-${u}-${t}-${s}`,name:`${s} ${s===1?"column":"columns"}${Math.ceil(t/s)>1?` \xD7 ${Math.ceil(t/s)} rows`:""} \xB7 ${u}`,kind:u,columns:s,cells:w,fontSize:S,titleSize:d,titleBox:c,introBox:g,warning:M>.5?"Dense content: check the fit or split this slide.":""},score:M*20+Math.abs(s-a)+(u==="columns"?.15:0)})}return p.sort((s,u)=>s.score-u.score).map(s=>s.plan)}function X(n,e={}){let r=q(n),l=r.groups.length>12;l&&(r={...r,intro:"",groups:[{heading:"",body:String(n).replace(/^#{1,3}\s+[^\n]*\n?/,"")}]});let i=O(r,e);if(l)for(let o of i)o.warning="Split this content across slides for readable text.";let c=/^flow-(cards|columns|steps)-\d+-(\d)$/.exec(e.recipe??"");return{content:r,choices:i,plan:i.find(o=>o.id===e.recipe)??i.find(o=>c&&o.kind===c[1]&&o.columns===Number(c[2]))??i[0]}}return N(Y);})();
// === /lolly:shared slide-composition ===

var _slideMaster = null;
async function readCompositionMaster() {
  try {
    if (!host.assets.query || !host.assets.bytes) return null;
    var refs = await host.assets.query({ type: 'data', tags: ['slides', 'slide-master'] });
    if (!refs || !refs.length) return null;
    var file = JSON.parse(new TextDecoder().decode(await host.assets.bytes(refs[0])));
    var master = file.version === 1 && file.masters && file.masters[0];
    return master && master.size && master.size.height > 0 && master.typeScale && Array.isArray(master.archetypes) ? master : null;
  } catch (e) { return null; }
}
function compositionBox(box) {
  return 'left:' + (box.x * 100) + '%;top:' + (box.y * 100) + '%;width:' + (box.w * 100) + '%;height:' + (box.h * 100) + '%;';
}
// Explicit markers travel through the same native text export as the list's words.
function compositionMarkdown(source) {
  var lists = [];
  return mdBox(source).replace(/<\/?(?:ul|ol)>|<li>/g, function(tag) {
    if (tag === '<ul>' || tag === '<ol>') { lists.push({ ordered: tag === '<ol>', count: 0 }); return tag; }
    if (tag === '</ul>' || tag === '</ol>') { lists.pop(); return tag; }
    var list = lists[lists.length - 1];
    if (!list) return tag;
    list.count++;
    return tag + '<span class="sl-flow-marker" aria-hidden="true">' + (list.ordered ? list.count + '.' : '•') + '</span>';
  });
}
/** Fits an arrangement to the area a look gives it: one column where the area is tall, and cells that use its height. */
function planForArea(result, recipe, within) {
  const body = within.master.archetypes[0].placeholders[1].box;
  const slim = body.w * within.aspect < body.h * 1.15;
  const n = result.content.groups.length;
  const kinds = slim && !recipe && n > 1 && n < 6 ? result.choices.filter((c) => c.columns === 1) : [];
  const plan = kinds.find((c) => c.kind === result.plan.kind) || kinds[0] || result.plan;
  if (plan.cells.length < 2) return plan;
  const top = Math.min(...plan.cells.map((c) => c.y));
  const tall = Math.max(...plan.cells.map((c) => c.y + c.h)) - top;
  const grow = Math.max(1, Math.min(body.h / tall, plan.kind === 'cards' ? 2.4 : 1.5));
  return { ...plan, cells: plan.cells.map((c) => ({ ...c, y: body.y + (c.y - top) * grow, h: c.h * grow })) };
}
function compositionPage(content, recipe, size, within) {
  var result = LollySlideComposition.composeSlideMarkdown(str(content), { recipe: str(recipe), master: within ? within.master : _slideMaster || undefined, aspect: within ? within.aspect : size === 'square' ? 1 : size === 'classic' ? 4 / 3 : 16 / 9 });
  if (within) result.plan = planForArea(result, recipe, within);
  var plan = result.plan;
  var cells = result.content.groups.map(function(group, i) {
    return { style: compositionBox(plan.cells[i] || plan.cells[0]), ordinal: group.ordinal || '',
      html: (group.heading ? '<h2>' + inlineMd(group.heading) + '</h2>' : '') + compositionMarkdown(group.body) };
  });
  return { kind: plan.kind, recipe: plan.id, cells: cells, title: inlineMd(result.content.title), intro: compositionMarkdown(result.content.intro),
    titleStyle: compositionBox(plan.titleBox), introStyle: compositionBox(plan.introBox),
    style: '--flow-body:' + (plan.fontSize * 100) + 'cqh;--flow-title:' + (plan.titleSize * 100) + 'cqh;',
    json: safeJson(Object.assign({ manual: !!recipe }, result)) };
}

var SLOTS_FOR = {
  auto: [],
  title:  [],
  bignum: [],
  mainpoint: [],
  section: [],
  quote: [],
  full:   ['media1'],
  hero:   ['media1'],
  split:  ['media1', 'media2'],
  stack:  ['media1', 'media2'],
  golden: ['media1', 'media2'],
  cols3:  ['media1', 'media2', 'media3'],
  grid4:  ['media1', 'media2', 'media3', 'media4']
};

var PAGED = { pdf: 1, pptx: 1, png: 1 };    // one slide per [data-pdf-page], all shown. png is the gallery cover's first slide; no export offers it.
var CLIP  = { mp4: 1, webm: 1, gif: 1, 'webp-anim': 1 };    // the deck plays and is captured frame by frame

// Entrance TRANSFORMS (opacity is decoupled - always a brief fade). Each value is
// the starting transform that eases to none over the transition length.
var DEFAULT_EASE = 'cubic-bezier(.22,.61,.36,1)';
var ENTER = {
  // 'none' = animation OFF (the default). For the timeline it behaves like a cut (no motion),
  // so a video export is still a plain held-slide slideshow; the STILLNESS of the preview comes
  // from the resting rootClass being sl-frozen (see compute), not from an empty timeline.
  none:  { from: 'none', cut: true },
  cut:   { from: 'none', cut: true },
  fade:  { from: 'none' },
  slide: { from: 'translateX(6%)' },
  zoom:  { from: 'scale(1.04)' },
  // With the look: the parts of a designed slide move by themselves (buildLookCss). A plain deck fades.
  match: { from: 'none' }
};
function entrance(kind) {
  var e = ENTER[kind] || ENTER.fade;
  return { from: e.from, ease: e.ease || DEFAULT_EASE, cut: !!e.cut };
}

// Shared with beforeExport/afterExport, which only receive format/opts/node.
var _totalDuration = 6;   // the authored timeline, in wall-clock seconds
var _clipMs = 0;          // the exported clip's length in ms - what the frame clock seeks across
var _loop = 'loop';
var _savedClass = null;
var _clock = null;
var _theme = null;   // resolved brand tokens (readBrandTheme) - cached across onInput
var _logos = null;   // resolved logo variants (resolveLogos) - cached across onInput

// ── helpers ──────────────────────────────────────────────────────────────────

function toInputs(model) {
  var o = {};
  model.forEach(function (i) { o[i.id] = i.value; });
  return o;
}
function num(v, d) { var x = Number(v); return isFinite(x) ? x : d; }
// === lolly:shared clamp - generated from community/_shared/math.js; edit there and run npm run sync:shared ===
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
// === /lolly:shared clamp ===
// === lolly:shared safeColor - generated from community/_shared/math.js; edit there and run npm run sync:shared ===
function safeColor(v, fallback) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return fallback;
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)$/i.test(s)) return s;
  if (s.length <= 256 && /^(?:(?:ok)?(?:lab|lch)\([-+0-9.eE%\s/]+\)|color\((?:srgb|srgb-linear|display-p3|rec2020)\s+[-+0-9.eE%\s/]+\))$/i.test(s)) return s;
  if (/^[a-zA-Z]+$/.test(s)) return s; // named colour (e.g. "transparent", "tomato")
  // A brand-token CSS var with an OPTIONAL literal-colour fallback - the documented
  // brand-inheritance path (brand-vars.ts injects --brand-primary/… onto the canvas root,
  // so a template can carry var(--brand-primary, #hex)). Strict on purpose: a var name and
  // at most one hex / named / rgb / hsl fallback, so nothing (no ; " ' < > { } or a nested
  // function) can break out of the style="…" property this value is interpolated into.
  if (/^var\(\s*--[a-zA-Z0-9-]+\s*(,\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]+|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)))?\s*\)$/.test(s)) return s;
  return fallback;
}
// === /lolly:shared safeColor ===
function str(v) { return (typeof v === 'string') ? v : (v == null ? '' : String(v)); }
// JSON safe to drop verbatim into <script type="application/json">: kill the only
// tag-closing sequence ("</script") by escaping '<', plus the JS line terminators.
function safeJson(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
function f4(x) { return Math.round(x * 10000) / 10000; }
// HTML-escape any text reaching the template (logic-less Handlebars won't escape
// {{{ }}}, so the hook owns the escaping).
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// A resolved asset ref → its URL. The runtime resolves every block asset field
// before onInit, INCLUDING the tool-URL path (a Lolly tool link picked in the
// asset picker's Tools tab is rendered to an image and handed back here), so a
// slot is just a url. An unresolvable slot arrives empty and renders as a panel.
function refUrl(r) { return (r && typeof r === 'object' && typeof r.url === 'string') ? r.url : ''; }

// WCAG-ish luminance of a #hex, to pick a contrasting ink. A colour we can't
// measure (a hand-written URL can name one) is assumed dark, which is what most
// colour names are.
function relLum(hex) {
  var s = str(hex).replace('#', '');
  if (!/^[0-9a-fA-F]{3,8}$/.test(s)) return 0;
  var h = s.length === 3 ? s.replace(/(.)/g, '$1$1') : (s + '000000').slice(0, 6);
  function lin(i) { var v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  return 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
}
function idealInk(hex) { return relLum(hex) < 0.5 ? '#ffffff' : '#141b2d'; }

// ── markdown → safe HTML ───────────────────────────────────────────────────────
// The content field is a plain markdown STRING. We NEVER hand raw HTML to the
// logic-less template: every text run is esc()'d FIRST, then only a fixed set of
// tags is introduced by operating on the already-escaped text - the doc-studio
// inline() discipline. This escape-first order is the entire security model: no
// piece of user text (cell, link text, list item, heading) can ever emit a live
// tag, so a `javascript:` URL or an `<img onerror>` in a cell is inert.
//
// Both slide modes (mdToParts for LAYOUT, mdBox for FREEFORM) share ONE block
// parser (renderBlocks) so they can't drift - they differ only in a class map and
// whether the first heading is lifted out as the slide title.

// A URL is safe only if it names an allowed scheme (http/https/mailto) or names no
// scheme at all (relative / scheme-relative / fragment / query). Everything else -
// javascript:, data:, vbscript:, file:, … - is dropped (the link renders as plain
// text). The probe strips control/whitespace chars first, so `java\tscript:` and
// friends can't smuggle a scheme past the test.
function safeUrl(u) {
  var s = str(u).trim();
  if (!s) return '';
  var probe = s.replace(/&amp;/g, '&').replace(/[\u0000-\u0020]+/g, '');
  // No scheme, or begins with a path/anchor/query → relative-ish, allowed.
  if (/^(\/\/|\/|\.|#|\?)/.test(probe) || !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(probe)) return s;
  // Has an explicit scheme → only the three safe ones survive.
  return /^(https?|mailto):/i.test(probe) ? s : '';
}

// Inline markdown on ONE run of already-user text. esc() runs first; every tag we
// add wraps escaped content, so nothing executable can appear. Order: pull code
// spans out to placeholders (their content stays literal), drop image markup to its
// alt text (media is a slot/box field, not inline), linkify with the URL allowlist,
// then emphasis, then restore the code spans.
function inlineMd(s) {
  var e = esc(s);
  var codes = [];
  e = e.replace(/`([^`]+)`/g, function (_, c) { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  e = e.replace(/!\[([^\]]*)\]\([^)\s]*\)/g, '$1');   // ![alt](url) → alt (images are fields, not inline)
  e = e.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, text, url) {
    var safe = safeUrl(url);
    return safe ? '<a href="' + safe + '">' + text + '</a>' : text;   // unsafe scheme → text only, no href
  });
  e = e.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  e = e.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  e = e.replace(/\u0000(\d+)\u0000/g, function (_, i) { return '<code>' + codes[+i] + '</code>'; });
  return e;
}

// ── table + list block helpers (shared by both modes) ──────────────────────────
// Split a pipe row into trimmed cells, stripping the optional outer pipes.
// `\|` is a literal pipe, not a delimiter (the pptx importer writes cell pipes
// escaped): a segment ending in a single backslash re-joins with the next one.
// Every other backslash passes through untouched.
function splitRow(line) {
  var parts = str(line).trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
  var cells = [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i];
    while (i + 1 < parts.length && /(^|[^\\])\\$/.test(p)) p = p.slice(0, -1) + '|' + parts[++i];
    cells.push(p.trim());
  }
  return cells;
}
// A separator row: `| :--- | ---: |`. Must contain a pipe (so a bare `---` HR/slide
// rule is never mistaken for one) and every cell is dashes with optional `:` ends.
function isSepRow(line) {
  var t = str(line).trim();
  if (t.indexOf('|') < 0) return false;
  var cells = splitRow(t);
  return cells.length > 0 && cells.every(function (c) { return /^:?-{1,}:?$/.test(c.trim()); });
}
// A separator cell → its column alignment. `:--`=left, `--:`=right, `:-:`=center,
// `--`=none (natural left, no inline style emitted).
function alignOf(c) {
  c = str(c).trim();
  var l = c.charAt(0) === ':', r = c.charAt(c.length - 1) === ':';
  return (l && r) ? 'center' : r ? 'right' : l ? 'left' : '';
}
// Read a table starting at `start` (header row; start+1 is the separator). Returns
// the HTML and the index of the LAST consumed line. Every cell goes through
// inlineMd (escaped). Ragged body rows are padded/truncated to the header's columns.
function readTable(lines, start, cls) {
  var header = splitRow(lines[start]);
  var seps = splitRow(lines[start + 1]);
  var ncol = header.length, aligns = [];
  for (var c = 0; c < ncol; c++) aligns.push(alignOf(seps[c] || ''));
  function cellRow(cells, tag) {
    var s = '<tr>';
    for (var k = 0; k < ncol; k++) {
      var a = aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '';
      s += '<' + tag + a + '>' + inlineMd(cells[k] != null ? cells[k] : '') + '</' + tag + '>';
    }
    return s + '</tr>';
  }
  var html = '<table' + cls.table + '><thead>' + cellRow(header, 'th') + '</thead><tbody>';
  var j = start + 2;
  for (; j < lines.length; j++) {
    var t = lines[j].trim();
    if (!t || t.indexOf('|') < 0) break;   // table ends at a blank / non-pipe line
    html += cellRow(splitRow(t), 'td');
  }
  return { html: html + '</tbody></table>', next: j - 1 };
}
// A closing code fence: a line that trims to nothing but the fence char (` or ~),
// repeated at least as many times as the opening fence.
function onlyFence(line, ch, minLen) {
  var s = str(line).trim();
  if (s.length < minLen) return false;
  for (var k = 0; k < s.length; k++) if (s.charAt(k) !== ch) return false;
  return true;
}
// A list-item line (indentation preserved for nesting). A tab counts as one level
// (== 2 spaces). Returns null for a non-item line.
function listItem(raw) {
  var m = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/.exec(raw);
  if (!m) return null;
  return { width: m[1].replace(/\t/g, '  ').length, ordered: /\d/.test(m[2]), text: m[3] };
}
// Render a run of list items into nested <ul>/<ol> using an indent stack: a deeper
// item opens a list INSIDE the still-open previous <li>; a shallower one pops back.
// Absolute indent is only ever compared relatively, so 2- and 4-space (and ragged)
// indentation both nest sensibly and it never throws.
function renderList(items, cls) {
  var out = '', stack = [];   // stack: { width, tag }
  for (var i = 0; i < items.length; i++) {
    var it = items[i], tag = it.ordered ? 'ol' : 'ul', open = it.ordered ? cls.ol : cls.ul;
    if (!stack.length) {
      out += '<' + tag + open + '>'; stack.push({ width: it.width, tag: tag });
    } else if (it.width > stack[stack.length - 1].width) {
      out += '<' + tag + open + '>'; stack.push({ width: it.width, tag: tag });   // deeper → nest
    } else {
      out += '</li>';                                                             // close previous item
      while (stack.length > 1 && it.width < stack[stack.length - 1].width) {
        out += '</' + stack.pop().tag + '></li>';                                 // pop deeper levels
      }
    }
    out += '<li>' + inlineMd(it.text);   // <li> left open - closed on dedent or at the end
  }
  while (stack.length) out += '</li></' + stack.pop().tag + '>';
  return out;
}

// The one block parser. `cls` supplies the class attribute for each block; `cls.h`
// is a function of the heading level. When `extractTitle` is set the first heading
// (any level) is lifted out as the slide title instead of emitted inline. Blocks:
// pipe tables, headings, ordered/unordered (nested) lists, and paragraphs.
function renderBlocks(md, cls, extractTitle) {
  var lines = str(md).replace(/\r/g, '').split('\n');
  var out = '', title = '', paraBuf = [], listBuf = [], quoteBuf = [];
  function flushPara() {
    if (paraBuf.length) { out += '<p' + cls.p + '>' + paraBuf.map(inlineMd).join('<br>') + '</p>'; paraBuf = []; }
  }
  function flushList() { if (listBuf.length) { out += renderList(listBuf, cls); listBuf = []; } }
  function flushQuote() {
    if (quoteBuf.length) { out += '<blockquote' + cls.quote + '>' + quoteBuf.map(inlineMd).join('<br>') + '</blockquote>'; quoteBuf = []; }
  }
  function flush() { flushPara(); flushList(); flushQuote(); }
  for (var i = 0; i < lines.length; i++) {
    var raw = lines[i], t = raw.trim();
    if (!t) { flush(); continue; }

    // Fenced code block (``` or ~~~). Its content is LITERAL - esc()'d, with NO inline
    // markdown and no block parsing - and it runs to the matching closing fence (a line
    // of the same fence char, at least as long) or to EOF. Checked before every other
    // block so ` # `, ` | ` or ` - ` INSIDE a code fence stay literal text.
    var fence = /^(`{3,}|~{3,})/.exec(t);
    if (fence) {
      flush();
      var fchar = fence[1].charAt(0), flen = fence[1].length, code = [], j = i + 1, closed = false;
      for (; j < lines.length; j++) {
        if (onlyFence(lines[j], fchar, flen)) { closed = true; break; }
        code.push(lines[j]);
      }
      out += '<pre' + cls.pre + '><code>' + esc(code.join('\n')) + '</code></pre>';
      i = closed ? j : lines.length;   // consume through the closing fence (or to EOF)
      continue;
    }
    // Table: a pipe header immediately followed by a separator row.
    if (t.indexOf('|') >= 0 && i + 1 < lines.length && isSepRow(lines[i + 1])) {
      flush();
      var tbl = readTable(lines, i, cls);
      out += tbl.html; i = tbl.next; continue;
    }
    // Heading (# / ## / ###). The first, when extracting, becomes the title.
    var h = /^(#{1,3})\s+(.*)$/.exec(t);
    if (h) {
      flush();
      var lvl = h[1].length, txt = inlineMd(h[2].replace(/\s+#+\s*$/, ''));
      if (extractTitle && !title) { title = txt; continue; }
      out += '<h' + lvl + cls.h(lvl) + '>' + txt + '</h' + lvl + '>';
      continue;
    }
    // Blockquote: one or more leading-`>` lines, buffered so a run renders as ONE
    // <blockquote>. The `>` (and one optional space) is stripped; the rest is inline
    // markdown. A blank line (handled above) ends the quote.
    if (t.charAt(0) === '>') {
      flushPara(); flushList();
      quoteBuf.push(t.replace(/^>\s?/, ''));
      continue;
    }
    // List item (indentation preserved - buffered so a whole run nests together).
    var li = listItem(raw);
    if (li) { flushPara(); flushQuote(); listBuf.push(li); continue; }
    // Anything else is paragraph text.
    flushList(); flushQuote();
    paraBuf.push(t);
  }
  flush();
  return { title: title, body: out };
}

// LAYOUT slides carry the sl-* classes (cqmin scale); the first heading is the
// title. FREEFORM boxes use bare tags styled off .sl-box-text (em scale) with every
// heading kept inline. Both run the identical parser above.
var CLS_LAYOUT = {
  p: ' class="sl-p"', ul: ' class="sl-ul"', ol: ' class="sl-ol"', table: ' class="sl-table"',
  quote: ' class="sl-quote"', pre: ' class="sl-pre"',
  h: function (lvl) { return ' class="sl-h sl-h' + lvl + '"'; }
};
var CLS_BOX = { p: '', ul: '', ol: '', table: '', quote: '', pre: '', h: function () { return ''; } };
function mdToParts(md) {
  var r = renderBlocks(md, CLS_LAYOUT, true);
  return { titleHtml: r.title, bodyHtml: r.body };
}
function mdBox(md) { return renderBlocks(md, CLS_BOX, false).body; }

// ── freeform boxes ──────────────────────────────────────────────────────────────
// A freeform slide carries a `boxes` array - the flat records the overlay drags
// around. The value arrives EITHER as a real array (overlay set it in-memory) OR as
// a JSON string (the declared `text` sub-field, so it round-trips through URL/session
// state). Tolerate both; anything malformed renders as an empty canvas, never throws.
function parseBoxes(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    var s = v.trim();
    if (!s) return [];
    try { var p = JSON.parse(s); return Array.isArray(p) ? p : []; } catch (e) { return []; }
  }
  return [];
}
// A box `src` is a resolved URL string, or a {url} asset ref (the engine does NOT
// auto-resolve refs nested inside a box - only DECLARED asset sub-fields - so the
// overlay hands us a URL). Only known-safe schemes reach an <img src>.
function boxUrl(src) {
  var s = (src && typeof src === 'object') ? refUrl(src) : str(src);
  s = s.trim();
  if (!s) return '';
  if (/^(https?:|data:|blob:)/i.test(s)) return s;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) return '';   // reject any other scheme (javascript:, etc.)
  return s;                                              // scheme-less: relative / same-origin path
}
// px on the 1920² native canvas → a % of the slide (which always fills the canvas).
function pctW(v) { return f4(num(v, 0) / NATIVE_W * 100) + '%'; }
function pctH(v) { return f4(num(v, 0) / NATIVE_H * 100) + '%'; }
var BOX_ALIGN = { l: 'left', left: 'left', c: 'center', center: 'center', centre: 'center', r: 'right', right: 'right' };
function boxAlign(v) { return BOX_ALIGN[str(v).toLowerCase()] || 'left'; }
// Where the text sits VERTICALLY inside the box it was given - the counterpart to align.
// Compact codes are what the overlay stores; the full words are what hand-written JSON and
// design-shaped boxes use, so both are read. Absent → top (the flow default, which
// is what every box authored before this field rendered as).
var BOX_VALIGN = { t: 't', top: 't', m: 'm', middle: 'm', center: 'm', centre: 'm', b: 'b', bottom: 'b' };
function boxValign(v) { return BOX_VALIGN[str(v).toLowerCase()] || 't'; }
// A kind:"box" is a plain filled shape (no text/image of its own). Its corner
// rounding and border MUST scale with the slide (the box is sized in % of the frame),
// so we express both in slide-relative units - cqw against the deck query container,
// exactly like box.fontSize - NOT fixed px. `radius` is authored in NATIVE px.
var BOX_SHAPES = { rect: 1, round: 1, pill: 1, ellipse: 1 };
function boxShape(v) { var s = str(v).toLowerCase(); return BOX_SHAPES[s] ? s : 'rect'; }
// `radius` is authored in NATIVE px, as EITHER one number (all four corners) or a
// [topLeft, topRight, bottomRight, bottomLeft] array - CSS corner order, so the four
// values pass straight through to border-radius. Anything malformed reads as 0.
function radiusList(b) {
  var r = b.radius;
  if (Array.isArray(r)) {
    var out = [];
    for (var i = 0; i < 4; i++) out.push(Math.max(0, num(r[i], 0)));
    return out;
  }
  var one = Math.max(0, num(r, 0));
  return [one, one, one, one];
}
function boxRadiusCss(b) {
  var shape = boxShape(b.shape);
  if (shape === 'pill') return '9999px';               // stadium ends, size-independent
  if (shape === 'ellipse') return '50%';               // border-radius:50% draws an ellipse
  // rect and round BOTH honour the authored corners - `shape` only names the two geometries
  // (pill/ellipse) that radius can't express, so there is no redundant shape⇄radius switch
  // to keep in sync. No radius at all → square corners, which is what `rect` has always been.
  var rs = radiusList(b);
  if (!rs[0] && !rs[1] && !rs[2] && !rs[3]) return '0';
  var css = [];
  for (var k = 0; k < 4; k++) css.push('calc(' + f4(rs[k] / NATIVE_W * 100) + 'cqw)');  // native px → slide-relative
  return css.join(' ');
}
function boxBorderCss(b) {
  var lw = num(b.lineWidth, 0);
  var lc = safeColor(b.lineColor, '');
  // Border only when BOTH a valid colour and a positive width are given; width in cqw
  // so the stroke scales with the slide like everything else.
  if (lc && lw > 0) return 'border: ' + f4(lw / NATIVE_W * 100) + 'cqw solid ' + lc;
  return '';
}
function renderBoxes(raw) {
  var boxes = parseBoxes(raw).slice(0, MAX_BOXES);
  var out = [];
  for (var i = 0; i < boxes.length; i++) {
    var b = boxes[i] || {};
    var kind = str(b.kind);
    var isBox = kind === 'box';
    var isImage = kind === 'image';
    var rot = num(b.rot, 0);
    var box = {
      isBox: isBox,
      isImage: isImage,
      kind: isBox ? 'box' : (isImage ? 'image' : 'text'),
      left: pctW(b.x), top: pctH(b.y), width: pctW(b.w), height: pctH(b.h),
      transform: (rot && isFinite(rot)) ? 'rotate(' + f4(rot) + 'deg)' : ''
    };
    if (isBox) {
      // A plain shape: solid fill (empty = transparent), slide-relative radius + border.
      // No markdown, no image - text/image layer as separate boxes above it (array
      // order is z-order). Every value is sanitised (safeColor / numeric coercion), so
      // nothing raw reaches the style attribute.
      box.fill = safeColor(b.fill, '');
      box.radiusCss = boxRadiusCss(b);
      box.borderCss = boxBorderCss(b);
      box.clipShape = (boxShape(b.shape) === 'ellipse');
    } else if (isImage) {
      box.url = boxUrl(b.src);
    } else {
      box.html = mdBox(str(b.text));
      box.color = safeColor(b.color, '');
      var fs = num(b.fontSize, 0);
      // The authored size in cqw so it scales with the canvas exactly like the box geometry.
      // It rides the --fs CUSTOM PROPERTY rather than font-size directly: styles.css reads it
      // back as `calc(var(--fs) * var(--fit))`, so the fit pass can scale the box by writing
      // one unitless number without destroying the authored size it has to scale FROM.
      box.fontSize = (fs > 0) ? f4(fs / NATIVE_W * 100) + 'cqw' : '';
      box.align = boxAlign(b.align);
      box.valign = boxValign(b.valign);
      box.fit = !!b.fit;
    }
    out.push(box);
  }
  return out;
}

// ── brand theme (host.tokens → the 7 semantic colours) ─────────────────────────
// SUSE + blank profiles declare NO color.semantic slots, so the static fallbacks
// rule unless a brand fills them in. Everything guarded - older/headless shells
// and blank brands just get the fallbacks.
function isHexish(s) { return typeof s === 'string' && /^#?[0-9a-fA-F]{3,8}$/.test(s.trim()); }
function normHex(s) { s = str(s).trim(); return /^[0-9a-fA-F]{3,8}$/.test(s) ? '#' + s : s; }
var THEME_FALLBACK = {
  primary: '#30ba78', onPrimary: '#ffffff', surface: '#ffffff', text: '#172029',
  secondary: '#2453ff', muted: '#6b7280', edge: '#e5e7eb',
  // extended template palette (see readBrandTheme; these are the token-less defaults)
  ink: '#172029', green: '#2453ff', mint: '#a7bafd', blue: '#30ba78', orange: '#7e878e',
  card: '#efefef', pine2: '#1a3f47', paleA: '#f4f7ff', paleB: '#d4ddfe'
};
async function readBrandTheme() {
  var T = {
    primary: THEME_FALLBACK.primary, onPrimary: THEME_FALLBACK.onPrimary, surface: THEME_FALLBACK.surface,
    text: THEME_FALLBACK.text, secondary: THEME_FALLBACK.secondary, muted: THEME_FALLBACK.muted, edge: THEME_FALLBACK.edge,
    ink: THEME_FALLBACK.ink, green: THEME_FALLBACK.green, mint: THEME_FALLBACK.mint, blue: THEME_FALLBACK.blue,
    orange: THEME_FALLBACK.orange, card: THEME_FALLBACK.card, pine2: THEME_FALLBACK.pine2,
    paleA: THEME_FALLBACK.paleA, paleB: THEME_FALLBACK.paleB
  };
  try {
    if (typeof host === 'undefined' || !host || !host.tokens || !host.tokens.colors) return T;
    var byPath = {};
    var sw = (await host.tokens.colors({ theme: 'light' })) || [];
    for (var i = 0; i < sw.length; i++) { var s = sw[i]; if (s && typeof s.value === 'string') byPath[s.path] = s.value; }
    var map = {
      'color.semantic.primary': 'primary', 'color.semantic.secondary': 'secondary',
      'color.semantic.surface': 'surface', 'color.semantic.text': 'text',
      'color.semantic.on-primary': 'onPrimary', 'color.semantic.muted': 'muted', 'color.semantic.edge': 'edge'
    };
    for (var p in map) if (isHexish(byPath[p])) T[map[p]] = normHex(byPath[p]);
    // Extended template palette (segmented brand bar, hero backgrounds, card wells).
    // Named brand hues verbatim when the pack exposes them; otherwise derived tints
    // from the pack's own colours so nothing off-brand leaks in.
    function pick(paths) { for (var k = 0; k < paths.length; k++) if (isHexish(byPath[paths[k]])) return normHex(byPath[paths[k]]); return ''; }
    T.ink = T.text; T.green = T.secondary;
    var mint = pick(['color.brand.mint']), blue = pick(['color.brand.waterhole']), orange = pick(['color.brand.persimmon']);
    T.mint = mint || mixHex(T.green, '#ffffff', 0.6);
    T.blue = blue || T.primary;
    T.orange = orange || mixHex(T.green, T.ink, 0.45);
    T.card = pick(['color.brand.fog']) || mixHex(T.surface, T.ink, 0.06);
    T.pine2 = pick(['color.ramp.pine.2']) || mixHex(T.ink, T.green, 0.28);
    T.paleA = pick(['color.ramp.pine.8']) || mixHex(T.green, '#ffffff', 0.92);
    T.paleB = pick(['color.ramp.jungle.7']) || mixHex(T.green, '#ffffff', 0.72);
    // The brand face - used by the exported layout gallery's text styles + theme fonts.
    if (host.tokens.resolve) {
      var f = await host.tokens.resolve('{font.brand}');
      if (typeof f === 'string' && f && f.indexOf('{') !== 0) T.font = f;
    }
  } catch (e) { /* keep fallbacks */ }
  return T;
}
// Mix two hexes (t 0..1 toward b) - derives tints for packs without named hues.
function mixHex(a, b, t) {
  var pa = hexToRgb(a), pb = hexToRgb(b);
  if (!pa || !pb) return a;
  function ch(i) { return Math.round(pa[i] + (pb[i] - pa[i]) * t); }
  function h2(v) { v = Math.max(0, Math.min(255, v)).toString(16); return v.length < 2 ? '0' + v : v; }
  return '#' + h2(ch(0)) + h2(ch(1)) + h2(ch(2));
}

// ── named schemes: {bg, ink, accent} derived from the resolved brand tokens ────
var SCHEMES = { auto: 1, brand: 1, light: 1, dark: 1, primary: 1, accent: 1 };
function normScheme(v, dflt) { v = str(v); return SCHEMES[v] ? v : (dflt || 'auto'); }
// WCAG contrast - host.color.contrast when the shell offers it (v1.40+), else a
// luminance-ratio approximation, so we pick a legible ink either way.
function contrastOf(a, b) {
  try { if (typeof host !== 'undefined' && host && host.color && host.color.contrast) { var r = host.color.contrast(a, b); if (isFinite(r)) return r; } } catch (e) { /* fall through */ }
  var la = relLum(a), lb = relLum(b), hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}
// Best legible ink for a background: the brand's light ink (surface) vs dark ink (text).
function pickInk(bg, T) {
  var light = T.surface || '#ffffff', dark = T.text || '#172029';
  return contrastOf(light, bg) >= contrastOf(dark, bg) ? light : dark;
}
function schemeColors(name, T) {
  switch (name) {
    case 'dark':    return { bg: T.text,      ink: T.surface,            accent: T.secondary };
    case 'primary': return { bg: T.primary,   ink: T.onPrimary,          accent: T.secondary };
    case 'accent':  return { bg: T.secondary, ink: pickInk(T.secondary, T), accent: T.primary };
    default:        return { bg: T.surface,   ink: T.text,               accent: T.primary };  // auto / brand / light
  }
}

// ── brand logo (host.assets - light/dark + colour/mono variant per slide) ──────
// Mirrors deck-studio resolveLogos: query by TAGS (portable across brands that
// follow the convention), identify the mono variant by its `mono` tag, and read
// each SVG's true aspect from its viewBox so a wide lockup is never clipped. Blank
// brands with no logo asset get nothing (guarded everywhere → no logo renders).
function hexToRgb(s) {
  s = str(s).trim();
  var m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(s);
  if (m) return [+m[1], +m[2], +m[3]];
  s = s.replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
  if (/^[0-9a-fA-F]{6,8}$/.test(s)) return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  return null;
}
function bgIsDark(bg) {
  var rgb = hexToRgb(bg);
  if (!rgb) return relLum(bg) < 0.4;
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) < 140;
}
var LOGO_MODES = { auto: 1, mono: 1, off: 1 };
function normLogo(v) { v = str(v); return LOGO_MODES[v] ? v : 'auto'; }

// ── text fit + vertical position (LAYOUT slides) ──────────────────────────────
// Both are per-slide with a deck-level default, the same shape as theme/logo: the slide
// says "auto" and inherits, or overrides outright.
function slideFit(v, deckOn) {
  var s = str(v);
  if (s === 'on') return true;
  if (s === 'off') return false;
  return !!deckOn;                     // 'auto' / absent / unknown → the deck's setting
}
// Only the `title` layout has free space to move the text into - every other layout pins the
// text band above a slot grid that grows to fill whatever's left, so a valign there would be
// a control that does nothing. The manifest gates the field to `title` (showFor); this
// returns '' for the rest so the template omits the attribute entirely rather than emitting
// an inert one.
var SLIDE_VALIGN = { top: 't', middle: 'm', bottom: 'b' };
function slideValign(v, layout) {
  if (layout !== 'title') return '';
  return SLIDE_VALIGN[str(v)] || 'm';   // absent → middle, which is what .sl-l-title has always been
}
async function svgAspect(url) {
  try {
    var svg = '';
    if (url.indexOf('data:') === 0) {
      var comma = url.indexOf(','), meta = url.slice(5, comma), data = url.slice(comma + 1);
      svg = /base64/i.test(meta) ? (typeof atob !== 'undefined' ? atob(data) : '') : decodeURIComponent(data);
    } else if (host.assets && host.assets.bytes) {
      // Portable read (v1.183): the same call answers in a page, a Worker and a headless shell.
      svg = new TextDecoder().decode(await host.assets.bytes(url));
    } else if (typeof fetch !== 'undefined') {
      svg = await (await fetch(url)).text();
    }
    var vb = /viewBox\s*=\s*["']([^"']+)["']/i.exec(svg);
    if (vb) { var pp = vb[1].trim().split(/[\s,]+/); var w = +pp[2], h = +pp[3]; if (w > 0 && h > 0) return w / h; }
  } catch (e) { /* fall back to metadata / default */ }
  return null;
}
async function resolveLogos() {
  var out = { onLight: { color: null, mono: null }, onDark: { color: null, mono: null } };
  try {
    if (typeof host === 'undefined' || !host || !host.assets || !host.assets.query) return out;
    async function q(tags) { try { return (await host.assets.query({ type: 'vector', tags: tags })) || []; } catch (e) { return []; } }
    async function resolve(ref) {
      if (!ref) return null;
      var url = ref.url, w = ref.width, h = ref.height;
      if ((!url || !w) && host.assets.get) {
        try { var full = await host.assets.get(ref.id); if (full) { url = full.url || url; w = full.width || w; h = full.height || h; } } catch (e) { /* keep what we have */ }
      }
      if (typeof url !== 'string' || !url) return null;
      var asp = (await svgAspect(url)) || (w && h ? w / h : 3.4);
      return { url: url, aspect: asp };
    }
    var sides = [['onLight', 'on-light'], ['onDark', 'on-dark']];
    for (var i = 0; i < sides.length; i++) {
      var key = sides[i][0], on = sides[i][1];
      var all = await q(['logo', on, 'horizontal']);
      if (!all.length) all = await q(['logo', on]);
      var monoList = await q(['logo', on, 'mono', 'horizontal']);
      if (!monoList.length) monoList = await q(['logo', on, 'mono']);
      var mono = monoList[0] || null, color = null;
      for (var k = 0; k < all.length; k++) { if (!mono || all[k].id !== mono.id) { color = all[k]; break; } }
      if (!color) color = all[0] || null;
      out[key].color = await resolve(color);
      out[key].mono = (await resolve(mono)) || out[key].color;
    }
  } catch (e) { /* no logos - decks just render without one */ }
  return out;
}
function pickLogo(logos, darkBg, mono) {
  if (!logos) return null;
  var g = darkBg ? logos.onDark : logos.onLight;
  return mono ? (g.mono || g.color) : (g.color || g.mono);
}

// ── custom typography + CSS (the "Style" section) ─────────────────────────────
// Two ways to restyle the whole deck, both scoped to it and applied to BOTH slide
// modes (layout + freeform):
//   1. Per-element size + weight overrides → CSS custom properties on the deck root.
//      styles.css reads each back as `calc(<authored size> * var(--ds-*-scale, 1))`
//      and `font-weight: var(--ds-*-weight, <default>)`, so a size stays a scale-
//      invariant RATIO (survives the preview→export upscale, and composes with the
//      text-fit multiplier) rather than a fixed px that would be wrong at export.
//   2. A raw CSS escape hatch → a <style> the template emits, wrapped in `.slides{…}`.
// Only NON-DEFAULT values are emitted, so an untouched deck computes exactly what it
// always did.
var STYLE_ELS = ['h1', 'h2', 'h3', 'ul', 'ol', 'quote', 'code', 'table'];
var STYLE_WEIGHTS = { '100': 1, '200': 1, '300': 1, '400': 1, '500': 1, '600': 1, '700': 1, '800': 1, '900': 1 };
function weightVal(v) { v = str(v).trim(); return STYLE_WEIGHTS[v] ? v : ''; }
// A size input is a PERCENT (100 = as authored). '' means "leave the default" so the
// var stays unset and the calc is inert.
function scaleVal(v) {
  var s = str(v).trim();
  if (!s) return '';
  var n = clamp(num(s, 100), 25, 300);
  return (Math.abs(n - 100) < 0.01) ? '' : String(f4(n / 100));
}
// A brand-font family name from the Font select. Stripped of anything that could break
// out of the inline style / font-family value, then wrapped in single quotes by the
// caller. '' = "Brand default" → no var → the element keeps inheriting the deck font.
function fontVal(v) {
  return str(v).replace(/["'`;{}<>\\\r\n]/g, '').trim();
}
// Per-element overrides → CSS custom properties on the deck root. An element is only
// emitted when its CHIP is on (inputs[<el>On]); toggling the chip off keeps the values
// in state but stops applying them - like a layer's visibility. Within an on element,
// each of size / weight / font is emitted only when it departs from the default.
function buildStyleVars(inputs) {
  var out = '';
  for (var i = 0; i < STYLE_ELS.length; i++) {
    var e = STYLE_ELS[i];
    if (!inputs[e + 'On']) continue;
    var sc = scaleVal(inputs[e + 'Size']);
    if (sc) out += '--ds-' + e + '-scale:' + sc + ';';
    var w = weightVal(inputs[e + 'Weight']);
    if (w) out += '--ds-' + e + '-weight:' + w + ';';
    var fam = fontVal(inputs[e + 'Font']);
    if (fam) {
      // Bake an element-appropriate fallback INTO the var value so a failed/absent
      // font degrades sensibly: code → the mono stack, everything else → the brand
      // font. The CSS-side `var(--ds-*-family, …)` fallback only fires when UNSET.
      var fb = (e === 'code')
        ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
        : "var(--font-brand, ui-sans-serif, system-ui, sans-serif)";
      out += '--ds-' + e + "-family:'" + fam + "', " + fb + ';';
    }
  }
  return out;
}
// The raw CSS box. The shell scopes every template <style> to the tool canvas, but we
// ALSO wrap the user's CSS in `.slides { … }`: with native CSS nesting that both keeps
// it scoped in shells that don't (defence in depth) and lifts its specificity over the
// tool's own class rules, so a plain `h1 { font-size: … }` actually takes. Two things
// are neutralised: `</style` (the one HTML-level breakout out of the <style> element)
// and `@import` (an external fetch - this deck is offline-first). Everything else is
// the user's own CSS in their own canvas.
function buildUserCss(v) {
  var css = str(v);
  if (!css.trim()) return '';
  css = css.replace(/<\/(style)/gi, '<\\/$1').replace(/@import[^;]*;?/gi, '');
  return '.slides {\n' + css + '\n}';
}

// ── the work ─────────────────────────────────────────────────────────────────

/**
 * Per-slide @keyframes on the shared timeline, plus the .sl-anim play bindings and
 * the .sl-frozen hold. Slide 0 is the static base layer (styles.css keeps it at
 * opacity 1), so only 1..n-1 animate.
 */
function buildAnimCss(n, startS, inS, R, T, motion, loop, focusIdx) {
  var iter = (loop === 'once') ? '1' : 'infinite';
  var e = entrance(motion);
  var keyframes = [];
  var bindings = [];

  for (var k = 1; k < n; k++) {
    var pStart = f4(startS[k] / R * 100);            // the slide starts arriving
    var pIn = f4((startS[k] + inS[k]) / R * 100);    // the transform has settled
    // Two decoupled tracks on the shared timeline. When a TRANSFORM carries the
    // entrance (slide/zoom) it eases from → none over the whole length while opacity
    // ramps 0→1 in a short window on top, so it never lingers. A fade has no
    // transform, so opacity IS the entrance and takes the whole length - capping it
    // would leave "Transition length" doing nothing for the default transition. A cut
    // is a near-instant flash either way.
    var opSec = e.cut ? Math.min(inS[k], 0.04)
      : (e.from === 'none') ? inS[k]
      : Math.min(inS[k], OPACITY_SEC);
    var pOp = f4((startS[k] + opSec) / R * 100);
    keyframes.push(
      '@keyframes slO' + k + '{' +
        '0%{opacity:0}' + pStart + '%{opacity:0;animation-timing-function:ease-out}' +
        pOp + '%{opacity:1}100%{opacity:1}}'
    );
    var anim = 'slO' + k + ' ' + T + 's ' + iter + ' both linear';
    if (e.from !== 'none') {
      keyframes.push(
        '@keyframes slT' + k + '{' +
          '0%{transform:' + e.from + '}' +
          pStart + '%{transform:' + e.from + ';animation-timing-function:' + e.ease + '}' +
          pIn + '%{transform:none}100%{transform:none}}'
      );
      anim += ',slT' + k + ' ' + T + 's ' + iter + ' both linear';
    }
    bindings.push('.slides.sl-anim .sl-slide--' + k + '{animation:' + anim + '}');
  }

  // Editor freeze - hold the slide being edited (styles.css hides the rest, and takes
  // pointer-events off ALL of them: every slide is a full-frame layer, so the topmost one
  // would otherwise swallow clicks meant for the visible one). Re-arm both on the focused
  // slide, so on-canvas editing can hit-test its real text.
  var freeze = (focusIdx >= 0)
    ? '.slides.sl-frozen .sl-slide--' + focusIdx + '{opacity:1!important;pointer-events:auto}'
    : '';

  return keyframes.join('') + bindings.join('') + freeze;
}

// ── looks ────────────────────────────────────────────────────────────────────
// A look is a set of slides drawn to belong together. For each kind of slide and each shape of page it says
// where the fields of colour, the words and the pictures go. Every slide of a look has the same number of
// fields, so on the timeline a field can travel from its place on one slide to its place on the next.
// Lengths are pixels on the canvas the slide is drawn for, turned into percentages at the end.
const LOOKS = { fields: 1, editorial: 1, blocks: 1, spotlight: 1 };
const KIND = {
  title: 'title', section: 'section', mainpoint: 'point', quote: 'quote', bignum: 'number', full: 'photo',
  hero: 'hero', split: 'two', golden: 'two', stack: 'two', cols3: 'many', grid4: 'many', auto: 'text',
};
// The ground each kind of slide gets when neither the slide nor the deck names one: colour for the slides that
// speak, paper for the ones that are read.
const RHYTHM = {
  fields: { title: 'primary', section: 'light', point: 'dark', quote: 'light', number: 'light' },
  blocks: {},
  editorial: { section: 'primary', quote: 'dark' },
  spotlight: { title: 'dark', section: 'primary', point: 'dark', quote: 'dark', number: 'dark', photo: 'dark', hero: 'dark', two: 'dark', many: 'dark', text: 'dark' },
};
const apart = (a, b) => {
  const [p, q] = [hexToRgb(a), hexToRgb(b)];
  return !p || !q || Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 70;
};
/** The colours of one slide: its ground, the inks on it, and four field colours that differ from it and from each other. */
function lookColors(scheme, T, over) {
  const c = schemeColors(scheme, T);
  const ground = over || c.bg;
  const ink = over ? pickInk(over, T) : contrastOf(c.ink, ground) >= 4.5 ? c.ink : pickInk(ground, T);
  const tint = mixHex(T.surface, T.primary, 0.16);
  const deep = mixHex(T.text, T.primary, 0.3);
  const order = { light: [T.primary, tint, T.secondary, T.mint], dark: [T.primary, deep, T.secondary, T.mint], primary: [T.text, deep, T.secondary, tint], accent: [T.text, tint, T.primary, T.mint] };
  const spare = [T.primary, T.mint, tint, T.secondary, T.text, T.orange, T.paleB, deep, T.surface, mixHex(T.primary, T.text, 0.5), mixHex(T.surface, T.text, 0.3)];
  const f = [];
  for (const want of [...(order[scheme] || order.light), ...spare]) {
    if (f.length < 4 && apart(want, ground) && f.every((had) => apart(had, want))) f.push(want);
  }
  while (f.length < 4) f.push(ink);
  // As much of the brand colour as the words on top of it can stand.
  let glow = '';
  for (const lead of [T.primary, T.secondary, T.mint]) {
    let g = ground;
    for (let k = 1; k <= 20 && contrastOf(mixHex(ground, lead, k / 20), ink) >= 4.6; k++) g = mixHex(ground, lead, k / 20);
    if (!glow && contrastOf(g, ground) >= 1.45 && apart(g, ground)) glow = g;
  }
  if (!glow) glow = mixHex(ground, ink, 0.12);
  const mark = [T.primary, T.secondary, ink].find((x) => contrastOf(x, ground) >= 3) || ink;
  return { ground, ink, f, glow, mark, tint };
}

/**
 * Where everything goes. `has` says which parts there are. The answer holds
 * `fields` {x,y,w,h,c,r}, `lines` (thin rules), `slots`, `head` and `body` {x,y,w,h,fs,va,al}, `flow` (the
 * area for text that arranges itself) and `foot` {x,w,y}, the row for the logo and the slide number.
 */
function placeLook(look, kind, layout, W, H, has, C, at) {
  const u = Math.min(W, H) / 100;
  const m = u * 6.4;
  const wide = W / H >= 1.15;
  const tall = W / H < 0.85;
  const row = 4.4 * u;
  const low = m + row + 4 * u;
  const o = { fields: [], lines: [], slots: [], ground: C.ground, foot: { x: m, y: H - m - row, w: W - 2 * m } };
  const f = (x, y, w, h, c, r) => o.fields.push({ x: x * W, y: y * H, w: w * W, h: h * H, c, r: r || 0 });
  const head = (x, y, w, h, fs, va, al) => { o.head = { x, y, w, h: Math.max(h, u), fs: fs * u, va: va || 't', al: al || 'left' }; };
  const body = (x, y, w, h, fs, va, al) => { o.body = { x, y, w, h: Math.max(h, u), fs: fs * u, va: va || 't', al: al || 'left' }; };
  // Words that share a column: the headline takes what it needs and the text goes under it.
  const column = (x, y, w, h, fs, va, al, share) => {
    const cut = has.body ? (share || 0.6) : 1;
    const gap = has.body ? 2.4 * u : 0;
    if (has.body) o.both = { x, y, w, h, fs: fs * u, va: va || 't', al: al || 'left' };
    head(x, y, w, h * cut - gap, fs, va, al);
    body(x, y + h * cut, w, h * (1 - cut), Math.min(4, fs * 0.5), 't', al);
  };
  // A run of equal cells, side by side or one under the other.
  const cells = (x, y, w, h, across, down, gap, first) => {
    for (let r = 0; r < down; r++) for (let c = 0; c < across; c++) {
      const cw = (w - gap * (across - 1)) / across, ch = (h - gap * (down - 1)) / down;
      const lead = first && across === 2 && down === 1 ? w * first - gap / 2 : cw;
      const rest = first && across === 2 && down === 1 ? w - lead - gap : cw;
      o.slots.push(first && across === 2 && down === 1
        ? { x: c ? x + lead + gap : x, y, w: c ? rest : lead, h }
        : { x: x + c * (cw + gap), y: y + r * (ch + gap), w: cw, h: ch });
    }
  };
  const golden = layout === 'golden' ? 0.618 : 0;

  if (look === 'fields') {
    const [a, b, c] = C.f;
    if (wide) {
      if (kind === 'title') {
        f(0.8, 0, 0.2, 1, a); f(0.8, 0, 0.2, 0.4, c);
        const base = has.body ? 0.7 : 0.8;
        head(m, m * 1.4, W * 0.8 - m * 2, H * base - m * 1.4, 17, 'b');
        body(m, H * base + 3 * u, W * 0.6, H * (1 - base) - low - 3 * u, 4.4);
        o.foot.w = W * 0.8 - 2 * m;
      } else if (kind === 'section') {
        f(0, 0, 0.56, 1, a); f(0.56, 0.7, 0.44, 0.3, b);
        head(m, m * 1.4, W * 0.56 - 2 * m, H - m * 1.4 - low, 13, 'b');
        body(W * 0.56 + m, m * 1.4, W * 0.44 - 2 * m, H * 0.7 - 2.6 * m, 4.6);
        o.foot.w = W * 0.56 - 2 * m;
      } else if (kind === 'point') {
        f(0, 0, 0.055, 1, a); f(0, 0.62, 0.055, 0.38, c);
        const x = W * 0.055 + m;
        head(x, m * 1.4, W * 0.84 - x, H * (has.body ? 0.66 : 0.8) - m * 1.4, 13, has.body ? 'b' : 'm');
        body(x, H * 0.7, W * 0.6, H * 0.3 - low, 4.4);
        o.foot = { x, y: o.foot.y, w: W - m - x };
      } else if (kind === 'quote') {
        f(0, 0.76, 1, 0.24, a); f(0, 0.76, 0.2, 0.24, c);
        head(m, m * 1.4, W * 0.86 - m, H * 0.76 - m * 2.4, 10.5, 'm');
        body(W * 0.2 + m * 0.8, H * 0.76 + m * 0.6, W * 0.56, H * 0.24 - m * 1.2, 4, 'm');
        o.foot = { x: m, y: H * 0.88 - row / 2, w: W - 2 * m };
      } else if (kind === 'number') {
        f(0, 0, 0.62, 1, a); f(0.62, 0, 0.38, 0.34, b);
        head(m, m, W * 0.62 - 2 * m, H - m - low, 50, 'm');
        body(W * 0.62 + m * 0.9, H * 0.34 + m * 0.8, W * 0.38 - m * 1.8, H * 0.66 - m * 0.8 - low, 4.8);
        o.foot.w = W * 0.62 - 2 * m;
      } else if (kind === 'photo') {
        o.slots.push({ x: 0, y: 0, w: W, h: H }); o.under = true;
        f(0, 0.6, 0.5, 0.4, a); f(0.5, 0.88, 0.09, 0.12, c);
        column(m, H * 0.6 + m * 0.8, W * 0.5 - 2 * m, H * 0.4 - m * 0.8 - low, 8.5, 't', 'left', 0.62);
        o.foot.w = W * 0.5 - 2 * m;
      } else if (kind === 'hero') {
        f(0, 0, 0.42, 1, a); f(0, 0.84, 0.42, 0.16, c);
        o.slots.push({ x: W * 0.42, y: 0, w: W * 0.58, h: H });
        column(m, m * 1.2, W * 0.42 - 1.8 * m, H * 0.84 - m * 2, 9.5, 't');
        o.foot = { x: m, y: H * 0.92 - row / 2, w: W * 0.42 - 2 * m };
      } else if (layout === 'stack' || layout === 'grid4') {
        f(0, 0, 0.36, 1, a); f(0, 0.84, 0.36, 0.16, c);
        if (layout === 'stack') cells(W * 0.36, 0, W * 0.64, H, 1, 2, 0); else cells(W * 0.36, 0, W * 0.64, H, 2, 2, 0);
        column(m, m * 1.2, W * 0.36 - 1.7 * m, H * 0.84 - m * 2, 8.4, 't');
        o.foot = { x: m, y: H * 0.92 - row / 2, w: W * 0.36 - 2 * m };
      } else if (kind === 'two' || kind === 'many') {
        const base = 1 - (row + 1.3 * m) / H;
        f(0, 0, 1, 0.3, a); f(0, base, 1, 1 - base, b);
        cells(0, H * 0.3, W, H * (base - 0.3), kind === 'two' ? 2 : 3, 1, 0, golden);
        const half = has.body ? 0.54 : 0.86;
        head(m, m * 0.8, W * half - m, H * 0.3 - m * 1.6, 8.4, 'm');
        body(W * 0.6, m * 0.8, W * 0.4 - m, H * 0.3 - m * 1.6, 3.6, 'm');
        o.foot = { x: m, y: H * (base + (1 - base) / 2) - row / 2, w: W - 2 * m };
      } else {
        f(0, 0, 0.34, 1, a); f(0, 0.84, 0.34, 0.16, c);
        head(m, m * 1.2, W * 0.34 - 1.7 * m, H * 0.84 - m * 2, 8.4, 't');
        o.flow = { x: W * 0.34 + m, y: m * 1.2, w: W * 0.66 - 2 * m, h: H - 2.4 * m };
        o.foot = { x: m, y: H * 0.92 - row / 2, w: W * 0.34 - 2 * m };
      }
    } else {
      const band = 1 - (row + 1.7 * m) / H;
      const bandRow = H * (band + (1 - band) / 2) - row / 2;
      const strip = () => { f(0, band, 1, 1 - band, a); f(0.66, band, 0.34, 1 - band, c); o.foot = { x: m, y: bandRow, w: W - 2 * m }; };
      if (kind === 'title') {
        strip();
        const base = has.body ? band - 0.2 : band;
        head(m, m * 1.4, W - 2 * m, H * base - m * 2.2, 17, 'b');
        body(m, H * base, W - 3 * m, H * (band - base) - m * 0.8, 5);
      } else if (kind === 'section') {
        f(0, 0, 1, 0.58, a); f(0, 0.58, 0.34, 0.05, c);
        head(m, m * 1.4, W - 2 * m, H * 0.58 - m * 2.4, 14, 'b');
        body(m, H * 0.63 + m, W - 2 * m, H * 0.37 - m - low, 5);
      } else if (kind === 'point') {
        f(0, 0, 1, 0.05, a); f(0.66, 0, 0.34, 0.05, c);
        column(m, H * 0.05 + m, W - 2 * m, H * 0.95 - m - low, 14, has.body ? 'b' : 'm', 'left', 0.72);
      } else if (kind === 'quote') {
        strip();
        head(m, m * 1.4, W - 2 * m, H * (has.body ? band - 0.16 : band) - m * 2.2, 11, 'm');
        body(m, H * (band - 0.14), W - 2 * m, H * 0.14 - m * 0.6, 4.6);
      } else if (kind === 'number') {
        f(0, 0, 1, 0.56, a); f(0, 0.56, 1, 0.05, b);
        head(m, m, W - 2 * m, H * 0.56 - 2 * m, 50, 'm');
        body(m, H * 0.61 + m, W - 2 * m, H * 0.39 - m - low, 5.4);
      } else if (kind === 'photo') {
        o.slots.push({ x: 0, y: 0, w: W, h: H }); o.under = true;
        f(0, 0.64, 0.86, 0.36, a); f(0.86, 0.88, 0.14, 0.12, c);
        column(m, H * 0.64 + m * 0.8, W * 0.86 - 2 * m, H * 0.36 - m * 0.8 - low, 9.5, 't', 'left', 0.6);
        o.foot.w = W * 0.86 - 2 * m;
      } else if (kind === 'hero') {
        strip(); o.fields[0] = { x: 0, y: H * 0.52, w: W, h: H * 0.48, c: a, r: 0 };
        o.slots.push({ x: 0, y: 0, w: W, h: H * 0.52 });
        column(m, H * 0.52 + m, W - 2 * m, H * (band - 0.52) - m * 1.5, 9.5, 't', 'left', 0.55);
      } else if (kind === 'two' || kind === 'many') {
        const top = has.body ? 0.3 : 0.22;
        f(0, 0, 1, top, a); f(0, band, 1, 1 - band, b);
        const count = layout === 'grid4' ? [2, 2] : kind === 'two' ? (tall || layout === 'stack' ? [1, 2] : [2, 1]) : tall ? [1, 3] : [3, 1];
        cells(0, H * top, W, H * (band - top), count[0], count[1], 0, golden);
        column(m, m, W - 2 * m, H * top - m * 1.7, 8.6, has.body ? 't' : 'm', 'left', 0.62);
        o.foot = { x: m, y: bandRow, w: W - 2 * m };
      } else {
        f(0, 0, 1, 0.24, a); f(0, 0.24, 0.34, 0.02, c);
        head(m, m, W - 2 * m, H * 0.24 - 1.7 * m, 9, 'm');
        o.flow = { x: m, y: H * 0.26 + m, w: W - 2 * m, h: H * 0.74 - m - low };
      }
    }
  } else if (look === 'blocks') {
    const [a, b, c, d] = C.f;
    const tile = (i) => o.fields[i];
  // Words inside a tile; `keep` leaves the row at its top ('t') or foot ('b') to the logo and the slide number.
    const inside = (i, set, fs, va, share, keep) => { const t = tile(i), p = m * 0.86, k = keep ? row + p * 0.7 : 0; set(t.x + p, t.y + p + (keep === 't' ? k : 0), t.w - 2 * p, t.h - 2 * p - k, fs, va, 'left', share); };
    const footIn = (i) => { const t = tile(i), p = m * 0.86; o.foot = { x: t.x + p, y: t.y + t.h - p - row, w: t.w - 2 * p }; };
    if (wide) {
      if (kind === 'title') {
        f(0, 0, 0.64, 1, a); f(0.64, 0, 0.36, 0.5, b); f(0.64, 0.5, 0.18, 0.5, c); f(0.82, 0.5, 0.18, 0.5, d);
        inside(0, head, 17, 'b', 0, 't'); inside(1, body, 4.6, 't'); o.foot = { x: m * 0.86, y: m * 0.86, w: W * 0.64 - m * 1.72 };
      } else if (kind === 'section') {
        f(0.36, 0, 0.64, 1, a); f(0, 0, 0.36, 0.62, b); f(0, 0.62, 0.18, 0.38, c); f(0.18, 0.62, 0.18, 0.38, d);
        inside(0, head, 14, 'b', 0, 't'); inside(1, body, 4.6, 't'); o.foot = { x: W * 0.36 + m * 0.86, y: m * 0.86, w: W * 0.64 - m * 1.72 };
      } else if (kind === 'point') {
        f(0, 0, 1, 0.74, d); f(0, 0.74, 0.5, 0.26, a); f(0.5, 0.74, 0.25, 0.26, b); f(0.75, 0.74, 0.25, 0.26, c);
        inside(0, head, 14, 'b'); inside(1, body, 4.2, 'm'); footIn(3);
      } else if (kind === 'quote') {
        f(0.18, 0, 0.82, 0.78, b); f(0.18, 0.78, 0.82, 0.22, a); f(0, 0, 0.18, 0.5, c); f(0, 0.5, 0.18, 0.5, d);
        inside(0, head, 10.5, 'm'); inside(1, body, 4.2, 'm'); o.body.w = W * 0.6; o.foot = { x: 0, y: 0, w: 0, tiles: [3, 1] };
      } else if (kind === 'number') {
        f(0, 0, 0.6, 1, a); f(0.6, 0, 0.4, 0.62, b); f(0.6, 0.62, 0.2, 0.38, d); f(0.8, 0.62, 0.2, 0.38, c);
        inside(0, head, 50, 'm'); inside(1, body, 4.8, 't'); footIn(3);
      } else if (kind === 'photo') {
        const s = H * 0.22 / W;
        o.slots.push({ x: 0, y: 0, w: W, h: H }); o.under = true;
        f(0, 0.56, 0.46, 0.44, a); f(0.46, 0.78, s, 0.22, c); f(0.46 + s, 0.78, s, 0.22, d); f(1 - s, 0, s, 0.22, b);
        const t = tile(0), p = m * 0.86; column(p, t.y + p, t.w - 2 * p, t.h - p * 1.6 - row - p, 8.6, 't', 'left', 0.62); footIn(0);
      } else if (kind === 'hero') {
        f(0, 0, 0.42, 0.75, a); f(0, 0.75, 0.14, 0.25, b); f(0.14, 0.75, 0.14, 0.25, c); f(0.28, 0.75, 0.14, 0.25, d);
        o.slots.push({ x: W * 0.42, y: 0, w: W * 0.58, h: H });
        inside(0, column, 9.4, 't'); o.foot = { x: 0, y: 0, w: 0, tiles: [1, 3] };
      } else if (layout === 'grid4' || layout === 'stack') {
        f(0, 0, 0.36, 1, a);
        if (layout === 'stack') { f(0.36, 0, 0.64, 0.5, b); f(0.36, 0.5, 0.64, 0.5, c); f(0, 0.94, 0.36, 0.06, d); }
        else { f(0.36, 0, 0.32, 0.5, b); f(0.68, 0, 0.32, 0.5, c); f(0.36, 0.5, 0.32, 0.5, d); }
        cells(W * 0.36, 0, W * 0.64, H, layout === 'stack' ? 1 : 2, 2, 0);
        const p = m * 0.86; column(p, p, W * 0.36 - 2 * p, H - p * 3 - row, 8.4, 't'); footIn(0); if (layout === 'stack') o.foot.y -= H * 0.05;
      } else if (kind === 'two') {
        f(0, 0, 0.62, 0.32, a); f(0.62, 0, 0.38, 0.32, d); f(0, 0.32, golden || 0.5, 0.68, b); f(golden || 0.5, 0.32, 1 - (golden || 0.5), 0.68, c);
        cells(0, H * 0.32, W, H * 0.68, 2, 1, 0, golden);
        inside(0, head, 8.4, 'm'); inside(1, body, 3.6, 't', 0, 'b'); footIn(1);
      } else if (kind === 'many') {
        f(0, 0, 1, 0.32, a); f(0, 0.32, 1 / 3, 0.68, b); f(1 / 3, 0.32, 1 / 3, 0.68, c); f(2 / 3, 0.32, 1 / 3, 0.68, d);
        cells(0, H * 0.32, W, H * 0.68, 3, 1, 0);
        const p = m * 0.86;
        head(p, p, W * (has.body ? 0.5 : 0.76), H * 0.32 - 2 * p, 8.4, 'm'); body(W * 0.56, p, W * 0.24, H * 0.32 - 2 * p, 3.4, 'm');
        o.foot = { x: W * 0.82, y: H * 0.16 - row / 2, w: W * 0.18 - p };
      } else {
        f(0, 0, 0.36, 0.7, a); f(0, 0.7, 0.18, 0.3, c); f(0.18, 0.7, 0.18, 0.3, d); f(0.36, 0.965, 0.64, 0.035, b);
        inside(0, head, 8.4, 't'); o.foot = { x: 0, y: 0, w: 0, tiles: [1, 2] };
        o.flow = { x: W * 0.36 + m, y: m * 1.1, w: W * 0.64 - 2 * m, h: H * 0.965 - 2.2 * m };
      }
    } else {
      if (kind === 'title') {
        f(0, 0, 1, 0.64, a); f(0, 0.64, 0.6, 0.36, b); f(0.6, 0.64, 0.4, 0.18, c); f(0.6, 0.82, 0.4, 0.18, d);
        inside(0, head, 17, 'b'); inside(1, body, 5, 't'); footIn(3); o.foot.y = H * 0.91 - row / 2;
      } else if (kind === 'section') {
        f(0, 0.34, 1, 0.66, a); f(0, 0, 0.6, 0.34, b); f(0.6, 0, 0.4, 0.17, c); f(0.6, 0.17, 0.4, 0.17, d);
        inside(0, head, 14, 't', 0, 'b'); inside(1, body, 4.8, 't'); footIn(0);
      } else if (kind === 'point') {
        f(0, 0, 1, 0.74, d); f(0, 0.74, 0.5, 0.26, a); f(0.5, 0.74, 0.25, 0.26, b); f(0.75, 0.74, 0.25, 0.26, c);
        inside(0, head, 14, 'b'); inside(1, body, 4.2, 't'); o.foot = { x: 0, y: 0, w: 0, tiles: [2, 3] };
      } else if (kind === 'quote') {
        f(0, 0.14, 1, 0.66, b); f(0, 0.8, 1, 0.2, a); f(0, 0, 0.6, 0.14, c); f(0.6, 0, 0.4, 0.14, d);
        inside(0, head, 10.5, 'm'); inside(1, body, 4.6, 't'); o.foot = { x: 0, y: 0, w: 0, tiles: [2, 3] };
      } else if (kind === 'number') {
        f(0, 0, 1, 0.56, a); f(0, 0.56, 0.62, 0.44, b); f(0.62, 0.56, 0.38, 0.22, d); f(0.62, 0.78, 0.38, 0.22, c);
        inside(0, head, 50, 'm'); inside(1, body, 5, 't'); footIn(3);
      } else if (kind === 'photo') {
        o.slots.push({ x: 0, y: 0, w: W, h: H }); o.under = true;
        f(0, 0.64, 0.8, 0.36, a); f(0.8, 0.64, 0.2, 0.18, b); f(0.8, 0.82, 0.2, 0.18, c); f(0.8, 0, 0.2, 0.2 * W / H, d);
        const t = tile(0), p = m * 0.86; column(p, t.y + p, t.w - 2 * p, t.h - p * 1.6 - row - p, 9.4, 't', 'left', 0.6); footIn(0);
      } else if (kind === 'hero') {
        f(0, 0.5, 1, 0.36, a); f(0, 0.86, 1 / 3, 0.14, b); f(1 / 3, 0.86, 1 / 3, 0.14, c); f(2 / 3, 0.86, 1 / 3, 0.14, d);
        o.slots.push({ x: 0, y: 0, w: W, h: H * 0.5 });
        inside(0, column, 9.4, 't', 0.56); o.foot = { x: 0, y: 0, w: 0, tiles: [1, 3] };
      } else if (kind === 'two' || kind === 'many') {
        const top = 0.26;
        const count = layout === 'grid4' ? [2, 2] : kind === 'two' ? (tall || layout === 'stack' ? [1, 2] : [2, 1]) : tall ? [1, 3] : [3, 1];
        const end = 0.9;
        cells(0, H * top, W, H * (end - top), count[0], count[1], 0, golden);
        f(0, 0, 1, top, a);
        const s = o.slots, take = kind === 'two' ? 2 : 3;
        for (let i = 0; i < take; i++) o.fields.push({ ...s[i], c: [b, c, d][i], r: 0 });
        if (take === 2) f(0, end, 1, 1 - end, d);
        inside(0, column, 8.6, has.body ? 't' : 'm', 0.62);
        o.foot = { x: m * 0.86, y: H * (end + (1 - end) / 2) - row / 2, w: W - m * 1.72 };
      } else {
        f(0, 0, 1, 0.22, a); f(0, 0.9, 0.34, 0.1, c); f(0.34, 0.9, 0.33, 0.1, d); f(0.67, 0.9, 0.33, 0.1, b);
        inside(0, head, 9, 'm'); o.foot = { x: 0, y: 0, w: 0, tiles: [1, 3] };
        o.flow = { x: m, y: H * 0.22 + m, w: W - 2 * m, h: H * 0.68 - 2 * m };
      }
    }
  } else if (look === 'editorial') {
    const y0 = m + row + 2.4 * u;
    const top = y0 + 4.6 * u;
    const end = H - m;
    const thin = Math.max(0.16 * u, 1);
    o.foot = { x: m, y: m, w: W - 2 * m };
    o.fields.push({ x: m, y: y0, w: W - 2 * m, h: thin, c: C.ink, r: 0, o: 0.4 });
    o.fields.push({ x: m, y: y0 - 0.32 * u, w: (W - 2 * m) * at, h: 0.8 * u, c: C.mark, r: 0 });
    const gap = 2.6 * u;
    const T0 = H - top;
    if (wide) {
      if (kind === 'title') { head(m, top, W * 0.92 - m, T0 * (has.body ? 0.68 : 0.9), 18, 't'); body(W * 0.5, end - H * 0.2, W * 0.5 - m, H * 0.2, 4.4, 'b'); }
      else if (kind === 'section') { head(m, H * 0.42, W * 0.7 - m, end - H * 0.42, 15, 'b'); body(W * 0.62, top, W * 0.38 - m, H * 0.42 - top - 2 * u, 4.2); }
      else if (kind === 'point') { head(m, top, W * 0.9 - m, T0 * (has.body ? 0.62 : 0.88), 13, 't'); body(W * 0.38, end - H * 0.22, W * 0.5, H * 0.22, 4.4, 'b'); }
      else if (kind === 'quote') { head(W * 0.26, top, W * 0.74 - m, end - top, 9.6, 't'); body(m, top + 0.8 * u, W * 0.26 - m - gap * 1.6, H * 0.4, 3.6); }
      else if (kind === 'number') { head(m, top, W * 0.62 - m, end - top, 54, 'b'); body(W * 0.66, H * 0.5, W * 0.34 - m, end - H * 0.5 - 4 * u, 4.4, 'b'); }
      else if (kind === 'photo') { o.slots.push({ x: m, y: top, w: W - 2 * m, h: H * 0.56 }); const y = top + H * 0.56 + gap; head(m, y, W * (has.body ? 0.56 : 0.86) - m, end - y, 7.4, 't'); body(W * 0.62, y + 0.4 * u, W * 0.38 - m, end - y, 3.4); }
      else if (kind === 'hero') { o.slots.push({ x: W * 0.46, y: top, w: W * 0.54, h: H - top }); head(m, top - 1.2 * u, W * 0.46 - m - gap * 1.4, T0 * (has.body ? 0.56 : 0.88), 10, 't'); body(m, end - T0 * 0.36, W * 0.4 - m, T0 * 0.36, 3.8, 'b'); }
      else if (layout === 'stack' || layout === 'grid4') { cells(W * 0.4, top, W * 0.6 - m, end - top, layout === 'stack' ? 1 : 2, 2, gap); head(m, top - 1.2 * u, W * 0.4 - m - gap * 1.4, T0 * (has.body ? 0.56 : 0.88), 8.6, 't'); body(m, end - T0 * 0.36, W * 0.34 - m, T0 * 0.36, 3.6, 'b'); }
      else if (kind === 'two' || kind === 'many') { const y = top + H * 0.24; cells(m, y, W - 2 * m, end - y, kind === 'two' ? 2 : 3, 1, gap, golden); head(m, top - 1.2 * u, W * (has.body ? 0.56 : 0.9) - m, H * 0.24 - 1.6 * u, 8.4, 't'); body(W * 0.62, top, W * 0.38 - m, H * 0.24 - 3 * u, 3.4); }
      else { head(m, top - 1.2 * u, W * 0.32 - m - gap, end - top, 7.8, 't'); o.flow = { x: W * 0.36, y: top, w: W * 0.64 - m, h: end - top }; }
    } else {
      if (kind === 'title') { head(m, top, W - 2 * m, T0 * (has.body ? 0.68 : 0.9), 18, 't'); body(W * 0.24, end - H * 0.2, W * 0.76 - m, H * 0.2, 5, 'b'); }
      else if (kind === 'section') { head(m, H * 0.46, W - 2 * m, end - H * 0.46, 15, 'b'); body(W * 0.24, top, W * 0.76 - m, H * 0.46 - top - 2 * u, 4.8); }
      else if (kind === 'point') { head(m, top, W - 2 * m, T0 * (has.body ? 0.64 : 0.88), 14, 't'); body(W * 0.24, end - H * 0.22, W * 0.76 - m, H * 0.22, 4.8, 'b'); }
      else if (kind === 'quote') { head(m, top, W - 2 * m, T0 * (has.body ? 0.74 : 0.9), 11, 't'); body(m, end - H * 0.14, W - 2 * m, H * 0.14, 4.6, 'b'); }
      else if (kind === 'number') { head(m, top, W - 2 * m, T0 * 0.56, 54, 't'); body(W * 0.24, H * 0.66, W * 0.76 - m, end - H * 0.66, 5, 'b'); }
      else if (kind === 'photo' || kind === 'hero') { const s = kind === 'photo' ? 0.6 : 0.5; o.slots.push({ x: m, y: top, w: W - 2 * m, h: T0 * s }); column(m, top + T0 * s + gap, W - 2 * m, end - top - T0 * s - gap, 9, 't', 'left', 0.56); }
      else if (kind === 'two' || kind === 'many') {
        const cap = has.body ? 0.3 : 0.2;
        const count = layout === 'grid4' ? [2, 2] : kind === 'two' ? (tall || layout === 'stack' ? [1, 2] : [2, 1]) : tall ? [1, 3] : [3, 1];
        cells(m, top + T0 * cap, W - 2 * m, end - top - T0 * cap, count[0], count[1], gap, golden);
        column(m, top - 1.2 * u, W - 2 * m, T0 * cap - 1.6 * u, 8.8, 't', 'left', 0.62);
      } else { head(m, top - 1.2 * u, W - 2 * m, T0 * 0.2, 9, 't'); o.flow = { x: m, y: top + T0 * 0.22, w: W - 2 * m, h: end - top - T0 * 0.22 }; }
    }
  } else {
    // Spotlight: one disc of the brand colour that moves and grows, with everything centred on it.
    const disc = (cx, cy, d) => o.fields.push({ x: cx * W - d / 2, y: cy * H - d / 2, w: d, h: d, c: C.glow, r: 1 });
    const M = Math.min(W, H);
    const mid = (y, h, fs, w) => head(W * (1 - w) / 2, H * y, W * w, H * h, fs, 'm', 'center');
    const under = (y, h, fs, w, va) => body(W * (1 - w) / 2, H * y, W * w, H * h, fs, va || 't', 'center');
    const foot = 1 - low / H;
    const ring = (cx, cy, d) => o.slots.push({ x: cx - d / 2, y: cy - d / 2, w: d, h: d, r: 1 });
    // The rising disc either clears the logo in the corner or takes it in whole. It never cuts across it.
    const clear = W / 2 - H * 0.33;
    const rise = 2 * Math.hypot(H * 0.148, clear >= H * 0.5 ? Math.min(clear, H * 0.53) : W / 2 - H * 0.03);
    if (kind === 'title') { disc(0.5, wide ? 1.04 : 1.02, wide ? rise : H * 1.02); mid(0.14, has.body ? 0.46 : 0.62, 15, 0.8); under(0.64, foot - 0.64, 4.8, 0.6); }
    else if (kind === 'section') { disc(wide ? 0.1 : 0.5, wide ? 0.5 : 0.1, M * 0.95); mid(0.2, has.body ? 0.4 : 0.6, 13, 0.76); under(0.64, foot - 0.64, 4.6, 0.6); }
    else if (kind === 'point') { disc(0.5, 0.5, Math.hypot(W, H) * 1.06); mid(0.14, has.body ? 0.5 : 0.68, 13.5, 0.82); under(0.68, foot - 0.68, 4.6, 0.6); }
    else if (kind === 'quote') { disc(0.5, 0, M * 0.72); mid(0.14, has.body ? 0.56 : 0.68, 9.6, 0.78); under(0.74, foot - 0.74, 4.2, 0.6); }
    else if (kind === 'number') { disc(0.5, wide ? 0.42 : 0.4, M * (wide ? 0.78 : 0.86)); mid(wide ? 0.12 : 0.22, wide ? 0.6 : 0.36, 38, wide ? 0.7 : 0.84); under(wide ? 0.83 : 0.68, wide ? 0.1 : foot - 0.68, 4.4, 0.72, wide ? 'm' : 't'); o.aside = wide; }
    else if (kind === 'photo') {
      const d = M * (wide ? 0.86 : 0.78);
      o.slots.push({ x: 0, y: 0, w: W, h: H }); o.under = true;
      const [cx, cy] = wide ? [m + d / 2, H / 2] : [W / 2, H - m - d / 2];
      o.fields.push({ x: cx - d / 2, y: cy - d / 2, w: d, h: d, c: C.glow, r: 1 });
      column(cx - d * 0.36, cy - d * 0.3, d * 0.72, d * 0.6, 9, has.body ? 'b' : 'm', 'center', 0.6); o.quiet = true;
    } else if (kind === 'hero') {
      if (wide) { disc(0.56, 0.74, H * 0.5); ring(W * 0.73, H * 0.5, H * 0.84); column(m, H * 0.16, W * 0.46 - m * 1.4, H * foot - H * 0.2, 9.6, has.body ? 'b' : 'm', 'left', 0.6); }
      else { disc(0.2, 0.4, M * 0.5); ring(W * 0.5, H * 0.3, Math.min(W * 0.8, H * 0.46)); column(m, H * 0.57, W - 2 * m, H * foot - H * 0.57, 9.6, 't', 'center', 0.6); }
    } else if (kind === 'two' || kind === 'many') {
      const n = kind === 'two' ? 2 : layout === 'grid4' ? 4 : 3;
      const across = wide ? n : tall ? (n === 4 ? 2 : 1) : (n === 4 ? 2 : n);
      const down = Math.ceil(n / across);
      disc(0.5, 0, M * 0.6);
      const y1 = H * (has.body ? 0.34 : 0.27), y2 = H * foot;
      const cw = (W - 2 * m) / across, ch = (y2 - y1) / down;
      const d = Math.min(cw, ch) * 0.92;
      for (let i = 0; i < n; i++) ring(m + cw * (i % across + 0.5), y1 + ch * (Math.floor(i / across) + 0.5), d);
      o.cell = { w: cw * 0.9, h: ch * 0.92 };
      mid(0.07, 0.17, 7.6, 0.84); under(0.24, 0.09, 3.6, 0.7);
    } else {
      disc(wide ? 0.94 : 0.9, 0.06, M * 0.7); head(m, m, W * (wide ? 0.78 : 0.82) - m, H * 0.17, 8, 'm');
      o.flow = { x: m, y: H * 0.17 + m * 1.6, w: W - 2 * m, h: H * foot - H * 0.17 - m * 1.6 };
    }
  }
  return o;
}

/** One slide of a look, ready for the template: every part placed, coloured and measured against what is behind it. */
function designPage(look, layout, parts, slots, row, page, W, H, at, C, logos, brandLogo, pageNumbers, footerText, useMono) {
  const kind = KIND[layout] || 'text';
  const o = placeLook(look, kind, layout, W, H, { body: !!parts.bodyHtml }, C, at);
  const u = Math.min(W, H) / 100;
  const pos = (b) => 'left:' + f4(b.x / W * 100) + '%;top:' + f4(b.y / H * 100) + '%;width:' + f4(b.w / W * 100) + '%;height:' + f4(b.h / H * 100) + '%;';
  const behind = (x, y) => {
    for (let i = o.fields.length - 1; i >= 0; i--) {
      const b = o.fields[i];
      if (b.o) continue;
      if (b.r ? Math.hypot(x - b.x - b.w / 2, y - b.y - b.h / 2) <= b.w / 2 : x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.c;
    }
    return C.ground;
  };
  const inkOn = (c) => (contrastOf(C.ink, c) >= 4.5 ? C.ink : pickInk(c, page.T));
  const words = (b, role, html, more) => ({
    role, html, fit: true, va: b.va, style: pos(b) + 'text-align:' + b.al + ';--fs:' + f4(b.fs / u) + 'cqmin;color:' + inkOn(behind(b.x + (b.al === 'center' ? b.w / 2 : 2 * u), b.y + b.h / 2)) + ';' + (more || ''),
  });
  const texts = [];
  if (parts.titleHtml && parts.bodyHtml && o.both) {
    texts.push(words(o.both, 'both', '<div data-edit="title"><h1>' + parts.titleHtml + '</h1></div><div class="sl-under" data-edit="body">' + parts.bodyHtml + '</div>', '--under:' + f4(Math.max(3.8 * u / o.both.fs, 0.4)) + ';'));
  } else if (parts.titleHtml && o.head) texts.push(words(o.head, kind === 'number' ? 'number' : 'head', parts.titleHtml));
  if (parts.bodyHtml && o.body && !(parts.titleHtml && o.both)) texts.push(words(o.body, 'body', parts.bodyHtml));
  const pics = [];
  slots.forEach((slot, i) => {
    const b = o.slots[i];
    if (!b) return;
    const field = 'media' + (i + 1);
    if (slot.url) pics.push({ url: slot.url, field, round: !!b.r, style: pos(b) });
    else if (slot.html) {
      const p = look === 'editorial' ? 0 : 5.2 * u;
      const c = o.cell ? { x: b.x + b.w / 2 - o.cell.w / 2, y: b.y + b.h / 2 - o.cell.h / 2, w: o.cell.w, h: o.cell.h } : { x: b.x + p, y: b.y + p, w: b.w - 2 * p, h: b.h - 2 * p };
      if (look === 'editorial') o.lines.push({ x: b.x, y: b.y - 1.2 * u, w: b.w });
      texts.push(words({ ...c, fs: Math.max(4 * u, Math.min(6 * u, Math.sqrt(c.w * c.h) * 0.085)), va: o.cell ? 'm' : 't', al: o.cell ? 'center' : 'left' }, 'slot', slot.html));
      texts[texts.length - 1].field = field;
    } else pics.push({ url: '', field, round: !!b.r, style: pos(b) + (look === 'blocks' ? '' : 'background-color:' + mixHex(behind(b.x + b.w / 2, b.y + b.h / 2), C.ink, 0.1) + ';') });
  });

  // The logo, the footer line and the slide number share one row, or sit in two tiles of their own.
  const low = 4.4 * u, pad = 5.5 * u;
  const seat = (i) => { const t = o.fields[i]; return { x: t.x + pad, y: t.y + t.h - pad - low, w: t.w - 2 * pad }; };
  const left = o.foot.tiles ? seat(o.foot.tiles[0]) : o.foot;
  const right = o.foot.tiles ? seat(o.foot.tiles[1]) : o.foot;
  const foot = {};
  let used = 0;
  const mode = normLogo(row.logo);
  if (brandLogo && mode !== 'off' && logos) {
    const under = behind(left.x + u, left.y + low / 2);
    const v = pickLogo(logos, bgIsDark(under), mode === 'mono' || useMono || contrastOf(under, page.T.primary) < 2);
    if (v && v.url) {
      const aspect = v.aspect > 0 && isFinite(v.aspect) ? v.aspect : 3.4;
      const w = Math.min(low * aspect, left.w * (o.foot.tiles ? 1 : 0.7));
      used = w + 3 * u;
      foot.logo = { url: v.url, style: pos({ x: left.x, y: left.y + (low - w / aspect) / 2, w, h: w / aspect }) };
    }
  }
  if (pageNumbers) foot.page = { n: page.idx + 1, style: pos({ x: right.x + right.w - 10 * u, y: right.y, w: 10 * u, h: low }) + 'color:' + inkOn(behind(right.x + right.w - u, right.y + low / 2)) + ';' };
  if (footerText) {
    const room = o.foot.tiles ? 0 : left.w - used - (pageNumbers ? 11 * u : 0);
    const b = room > 26 * u ? { x: left.x + used, y: left.y, w: room, h: low } : { x: left.x, y: left.y - 3.4 * u, w: left.w, h: 3 * u };
    foot.text = { html: footerText, style: pos(b) + 'color:' + inkOn(behind(b.x + u, b.y + b.h / 2)) + ';' };
  }
  return {
    kind, W, H, under: !!o.under, ground: C.ground, ink: C.ink, accent: C.mark, flow: o.flow, headBox: o.head,
    boxes: o.fields.map((b) => ({ at: pos(b), c: b.c, r: !!b.r, o: b.o || 1 })),
    fields: o.fields.map((b, i) => ({ i, style: pos(b) + 'background-color:' + b.c + ';' + (b.r ? 'border-radius:50%;' : '') + (b.o ? 'opacity:' + b.o + ';' : '') })),
    lines: o.lines.map((b) => ({ style: 'left:' + f4(b.x / W * 100) + '%;top:' + f4(b.y / H * 100) + '%;width:' + f4(b.w / W * 100) + '%;background-color:' + C.ink + ';' })),
    pics: pics.map((p, i) => ({ ...p, i })), texts: texts.map((t, i) => ({ ...t, i, anim: '' })), foot,
  };
}

const EASE = 'cubic-bezier(.65,0,.2,1)';
/**
 * The timeline of a look. The fields of a slide start where the slide before left them and move to their own
 * places, the ground changes colour under them, pictures open and the words arrive in reading order. Before
 * the next slide the words leave, so only the fields carry over. A deck that loops joins its end to its start.
 */
function buildLookCss(pages, startS, inS, R, T, loop, focusIdx) {
  const n = pages.length, out = [], play = {};
  const iter = loop === 'once' ? '1' : 'infinite';
  const pct = (s) => f4(Math.max(0, Math.min(R, s)) / R * 100) + '%';
  const track = (name, sel, frames) => {
    out.push('@keyframes ' + name + '{' + frames.map((x) => x[0] + '{' + x[1] + '}').join('') + '}');
    (play[sel] = play[sel] || []).push(name);
  };
  for (let k = 0; k < n; k++) {
    const me = pages[k].design, S = startS[k], d = inS[k], E = k + 1 < n ? startS[k + 1] : R;
    const from = k ? pages[k - 1].design : loop !== 'once' && n > 1 ? pages[n - 1].design : null;
    const leaves = k + 1 < n ? !!pages[k + 1].design : loop !== 'once' && n > 1 && !!pages[0].design;
    const root = '.sl-slide--' + k;
    if (k) track('slO' + k, root, [['0%', 'opacity:0'], [pct(S), 'opacity:0;animation-timing-function:step-start'], [pct(S + 0.01), 'opacity:1'], ['100%', 'opacity:1']]);
    if (!me) continue;
    if (from && from.ground !== me.ground) track('slG' + k, root, [['0%', 'background-color:' + from.ground], [pct(S), 'background-color:' + from.ground + ';animation-timing-function:' + EASE], [pct(S + d), 'background-color:' + me.ground], ['100%', 'background-color:' + me.ground]]);
    me.boxes.forEach((b, i) => {
      const was = from && from.boxes[i];
      const own = b.at + 'background-color:' + b.c + ';opacity:' + b.o;
      const shut = b.at + 'background-color:' + b.c + ';opacity:' + b.o + ';clip-path:inset(0 100% 0 0)';
      const before = was ? was.at + 'background-color:' + was.c + ';opacity:' + was.o : shut;
      const lag = d * 0.08 * i;
      track('slF' + k + '_' + i, root + ' .sl-field--' + i, [['0%', before], [pct(S + lag), before + ';animation-timing-function:' + EASE], [pct(S + d + lag), own + (was ? '' : ';clip-path:inset(0 0 0 0)')], ['100%', own + (was ? '' : ';clip-path:inset(0 0 0 0)')]]);
    });
    const away = (more) => (leaves ? [[pct(E - 0.24), 'opacity:1;' + more + 'animation-timing-function:ease-in'], [pct(E - 0.02), 'opacity:0;' + more], ['100%', 'opacity:0;' + more]] : [['100%', 'opacity:1;' + more]]);
    me.pics.forEach((p, i) => {
      const shut = p.round ? 'clip-path:circle(0% at 50% 50%);' : 'clip-path:inset(0 0 100% 0);';
      const open = p.round ? 'clip-path:circle(50% at 50% 50%);' : 'clip-path:inset(0 0 0 0);';
      const b = S + d * 0.4 + i * 0.12;
      track('slP' + k + '_' + i, root + ' .sl-pic--' + i, [['0%', 'opacity:1;' + shut], [pct(b), 'opacity:1;' + shut + 'animation-timing-function:' + EASE], [pct(b + d * 0.8), 'opacity:1;' + open], ...away(open)]);
    });
    const words = me.texts.map((t) => '.sl-words--' + t.i);
    if (pages[k].composition) words.push('.sl-composition');
    if (me.lines.length) words.push('.sl-line');
    words.push('.sl-low');
    words.forEach((sel, i) => {
      const b = S + d * 0.6 + i * 0.1, low = sel === '.sl-low' || sel === '.sl-line' ? '' : 'transform:translateY(3cqmin);', still = low ? 'transform:none;' : '';
      track('slW' + k + '_' + i, root + ' ' + sel, [['0%', 'opacity:0;' + low], [pct(b), 'opacity:0;' + low + 'animation-timing-function:cubic-bezier(.2,.7,.2,1)'], [pct(b + 0.5), 'opacity:1;' + still], ...away(still)]);
    });
  }
  const bind = Object.keys(play).map((sel) => '.slides.sl-anim ' + sel + '{animation:' + play[sel].map((x) => x + ' ' + T + 's ' + iter + ' both linear').join(',') + '}');
  const freeze = focusIdx >= 0 ? '.slides.sl-frozen .sl-slide--' + focusIdx + '{opacity:1!important;pointer-events:auto}' : '';
  return out.join('') + bind.join('') + freeze;
}

// Bottom-corner furniture (per slide): the brand logo (bottom-left, light/dark or
// mono, per-slide override) and the page number (bottom-right). Both are REAL slide
// content - they export (never [data-export-hide]). The logo box is sized in cqh
// (share of the slide height) so it scales with any deck size; ~4cqh (SMALLER than
// deck-studio's 5.5%). Width follows the SVG's real aspect so a wide lockup fits
// `contain` without clipping.
function furniture(bg, row, theme, logos, pageNumbers, brandLogo, index, scheme) {
  var out = { logo: null, showPageNo: false, pageNo: index + 1 };
  out.showPageNo = !!pageNumbers;
  var mode = normLogo(row.logo);
  // On the accent scheme the background IS the brand accent/secondary - which in most brands
  // is (or is close to) the logomark colour, so a colour logo would clash or vanish into it.
  // Force the mono variant there (unless the slide explicitly turned the logo off).
  var useMono = (mode === 'mono') || (scheme === 'accent');
  if (brandLogo && mode !== 'off' && logos) {
    var v = pickLogo(logos, bgIsDark(bg), useMono);
    if (v && v.url) {
      var aspect = (v.aspect && isFinite(v.aspect) && v.aspect > 0) ? v.aspect : 3.4;
      // 4.4cqh: the SUSE brand template's logo height (4.4% of the slide).
      out.logo = { url: v.url, w: f4(4.4 * aspect) + 'cqh', h: '4.4cqh' };
    }
  }
  return out;
}

// ── the branded layout gallery (data-pptx-layouts → engine PptxLayout[]) ──────
// The .pptx export attaches 10 Google-canonical archetypes × light/dark = 20 branded
// layouts, so the exported file doubles as a working template: recipients build new
// slides from PowerPoint's "New Slide" gallery with the logo/footer riding along.
// Geometry follows the SUSE brand template (margins 3.4%, title strip 3.4–14.6%,
// body to 84.7%, logo bottom-left 2.4%/92% at 4.4% tall, number bottom-right).
// Authored in a fixed 1280×720 `ref` space - the export bridge rescales it into the
// real page box, so any deck size/aspect keeps the fractions.
var GALLERY = ['TITLE', 'SECTION_HEADER', 'TITLE_AND_BODY', 'TITLE_AND_TWO_COLUMNS', 'TITLE_ONLY', 'ONE_COLUMN_TEXT', 'MAIN_POINT', 'SECTION_TITLE_AND_DESCRIPTION', 'CAPTION_ONLY', 'BIG_NUMBER'];
var LAYOUT_TO_ARCH = {
  title: 'TITLE', section: 'SECTION_HEADER', quote: 'MAIN_POINT', full: 'CAPTION_ONLY', hero: 'CAPTION_ONLY', split: 'TITLE_AND_TWO_COLUMNS',
  stack: 'TITLE_AND_BODY', golden: 'TITLE_AND_TWO_COLUMNS', cols3: 'TITLE_AND_BODY', grid4: 'TITLE_AND_BODY',
  bignum: 'BIG_NUMBER', mainpoint: 'MAIN_POINT', freeform: 'TITLE_ONLY'
};
function galleryIndexFor(layout, darkBg) {
  var i = GALLERY.indexOf(LAYOUT_TO_ARCH[layout] || 'TITLE_AND_BODY');
  return (i < 0 ? 2 : i) * 2 + (darkBg ? 1 : 0);
}
// Furniture + decoration constants shared with the slide chrome (fractions of W/H),
// measured off the SUSE brand template. BAR = the segmented footer bar; STRIPES =
// the hero designs' decorative cluster; NUM_STRIPES = BIG_NUMBER's sparser rows.
var BAR_SEGS = [[0.4992, 0.1799, 'mint'], [0.6791, 0.0725, 'blue'], [0.7516, 0.0365, 'orange'], [0.7881, 0.2119, 'green']];
var STRIPES = [
  [0.8137, 0.4694, 0.1863, 'mint'], [0.8475, 0.5198, 0.1188, 'blue'], [0.7782, 0.5746, 0.128, 'mint'],
  [0.9663, 0.5198, 0.0337, 'orange'], [0.8137, 0.6337, 0.0924, 'ink'], [0.9061, 0.6337, 0.0939, 'blue'],
  [0.9352, 0.5746, 0.0659, 'mint'], [0.9336, 0.4146, 0.0664, 'ink'], [0.9336, 0.6928, 0.0664, 'ink'],
];
var NUM_STRIPES = [
  [0.7881, 0.385, 0.2119, 'green'], [0.8475, 0.435, 0.1188, 'blue'], [0.9663, 0.435, 0.0337, 'orange'],
  [0.82, 0.49, 0.18, 'mint'],
];
function galleryLayout(name, dark, T, logos, W, H, footerText, pageNumbers, brandLogo) {
  function px(f) { return Math.round(W * f); }
  function py(f) { return Math.round(H * f); }
  var HERO = { TITLE: 1, SECTION_HEADER: 1, MAIN_POINT: 1, CAPTION_ONLY: 1, BIG_NUMBER: 1 };
  var hero = !!HERO[name];
  var pineGrad = { grad: { stops: [{ pos: 0, color: T.ink }, { pos: 1, color: T.pine2 }], angle: 180 } };
  var bg, ink, titleInk;
  if (name === 'TITLE') {
    bg = { grad: { stops: [{ pos: 0, color: T.ink }, { pos: 1, color: T.pine2 }], angle: 90 } };
    ink = T.surface; titleInk = T.green;
  } else if (name === 'SECTION_HEADER') {
    bg = dark ? pineGrad : T.green;
    ink = dark ? T.surface : T.ink; titleInk = ink;
  } else if (name === 'MAIN_POINT') {
    bg = dark ? pineGrad : { grad: { stops: [{ pos: 0, color: T.paleA }, { pos: 1, color: T.paleB }], angle: 180 } };
    ink = dark ? T.surface : T.ink; titleInk = ink;
  } else if (name === 'CAPTION_ONLY') {
    bg = T.ink; ink = T.surface; titleInk = T.surface;
  } else {
    bg = dark ? T.ink : T.surface;
    ink = dark ? T.surface : T.ink; titleInk = ink;
  }
  var els = [], phs = [];
  var barDark = typeof bg !== 'string' || bgIsDark(bg);
  function stripes(list, side) {
    for (var i = 0; i < list.length; i++) {
      var st = list[i];
      var x = side < 0 ? 1 - st[0] - st[2] : st[0];
      var hue = st[3] === 'ink' && barDark ? 'green' : st[3];
      els.push({ t: 'rect', x: px(x), y: py(st[1]), w: px(st[2]), h: py(0.0206), fill: T[hue] });
    }
  }
  if (!hero) {
    for (var b = 0; b < BAR_SEGS.length; b++) {
      var seg = BAR_SEGS[b];
      els.push({ t: 'rect', x: px(seg[0]), y: py(0.9325), w: px(seg[1]) + 1, h: py(0.0206), fill: T[seg[2]] });
    }
    if (footerText) els.push({ t: 'text', x: px(0.16), y: py(0.9325), w: px(0.25), h: py(0.028), anchor: 't', paras: [{ runs: [{ text: footerText, sizePt: 8, color: ink, font: T.font }] }] });
  }
  if (brandLogo && logos) {
    var v = pickLogo(logos, barDark, false);
    if (v && v.url) {
      var aspect = (v.aspect && isFinite(v.aspect) && v.aspect > 0) ? v.aspect : 3.4;
      if (hero) {
        var hh = py(0.088);
        els.push({ t: 'image', x: px(0.053), y: py(0.075), w: Math.round(hh * aspect), h: hh, src: v.url, fit: 'contain' });
      } else {
        var lh = py(0.044);
        els.push({ t: 'image', x: px(0.024), y: py(0.92), w: Math.round(lh * aspect), h: lh, src: v.url, fit: 'contain' });
      }
    }
  }
  function ph(type, idx, xf, yf, wf, hf, style, prompt, anchor) {
    var pp = { type: type, x: px(xf), y: py(yf), w: px(wf), h: py(hf), style: style };
    if (idx != null) pp.idx = idx;
    if (prompt) pp.prompt = prompt;
    if (anchor) pp.anchor = anchor;
    phs.push(pp);
  }
  if (pageNumbers && name !== 'TITLE') ph('sldNum', 12, hero ? 0.9208 : 0.4232, 0.917, 0.06, 0.0516, { sizePt: 8, color: ink, align: 'ctr', font: T.font });
  var M = 0.0341;
  var titleStyle = { font: T.font, sizePt: 28, color: titleInk, align: 'l' };
  var bodyStyle = { font: T.font, sizePt: 18, color: ink, bullet: true };
  if (name === 'TITLE') {
    ph('ctrTitle', null, M, 0.22, 0.723, 0.399, { font: T.font, sizePt: 52, color: T.green }, 'Presentation title', 'b');
    ph('subTitle', 1, M, 0.646, 0.932, 0.154, { font: T.font, sizePt: 20, color: T.surface }, 'Subtitle');
  } else if (name === 'SECTION_HEADER' || name === 'MAIN_POINT') {
    if (name === 'SECTION_HEADER') stripes(STRIPES, 1);
    ph('title', null, 0.0533, 0.2537, 0.62, 0.6, { font: T.font, sizePt: 44, color: titleInk }, name === 'MAIN_POINT' ? 'One big statement' : 'Section header', 'ctr');
  } else if (name === 'TITLE_AND_BODY') {
    ph('title', null, M, 0.0342, 0.9318, 0.1113, titleStyle, 'Title', 'b');
    ph('body', 1, M, 0.1455, 0.9318, 0.7011, bodyStyle, 'Add your points');
  } else if (name === 'TITLE_AND_TWO_COLUMNS') {
    ph('title', null, M, 0.0342, 0.9318, 0.1113, titleStyle, 'Title', 'b');
    var rad = Math.round(py(0.6591) * 0.105);
    var cards = [[0.0358, 0.4571], [0.5071, 0.4571]];
    for (var c = 0; c < 2; c++) {
      els.push({ t: 'rect', x: px(cards[c][0]), y: py(0.2279), w: px(cards[c][1]), h: py(0.6591), fill: dark ? T.pine2 : T.card, radius: rad });
      ph('body', c + 1, cards[c][0] + 0.018, 0.2598, cards[c][1] - 0.036, 0.5974, bodyStyle, c ? 'Right column' : 'Left column');
    }
  } else if (name === 'TITLE_ONLY') {
    ph('title', null, M, 0.0342, 0.9318, 0.1113, titleStyle, 'Title', 'b');
  } else if (name === 'ONE_COLUMN_TEXT') {
    ph('title', null, M, 0.0342, 0.9318, 0.1113, titleStyle, 'Title', 'b');
    ph('body', 1, 0.22, 0.1455, 0.56, 0.7011, { font: T.font, sizePt: 18, color: ink }, 'A narrow, readable measure');
  } else if (name === 'SECTION_TITLE_AND_DESCRIPTION') {
    els.push({ t: 'rect', x: 0, y: 0, w: px(0.3314), h: H, fill: T.ink });
    ph('title', null, M, 0.0342, 0.267, 0.3144, { font: T.font, sizePt: 28, color: T.surface }, 'Section title', 'b');
    ph('body', 1, M, 0.3768, 0.2792, 0.4632, { font: T.font, sizePt: 15, color: T.surface }, 'Description');
  } else if (name === 'CAPTION_ONLY') {
    ph('title', null, M, 0.8, 0.9318, 0.14, { font: T.font, sizePt: 26, color: T.surface }, 'Caption');
  } else if (name === 'BIG_NUMBER') {
    stripes(NUM_STRIPES, 1); stripes(NUM_STRIPES, -1);
    ph('title', null, 0.225, 0.255, 0.563, 0.382, { font: T.font, sizePt: 84, color: dark ? T.surface : T.green, align: 'ctr' }, 'xx%', 'ctr');
    ph('body', 1, 0.225, 0.618, 0.563, 0.131, { font: T.font, sizePt: 18, color: ink, align: 'ctr' }, 'What the number means');
  }
  return { name: dark ? name + '_DARK' : name, bg: bg, elements: els, placeholders: phs };
}
function buildPptxLayouts(T, logos, footerText, pageNumbers, brandLogo) {
  var W = 1280, H = 720;
  var out = [];
  for (var i = 0; i < GALLERY.length; i++) {
    out.push(galleryLayout(GALLERY[i], false, T, logos, W, H, footerText, pageNumbers, brandLogo));
    out.push(galleryLayout(GALLERY[i], true, T, logos, W, H, footerText, pageNumbers, brandLogo));
  }
  return {
    ref: { w: W, h: H },
    // Mirrors the SUSE template's scheme shape: dk1 ink, accent1 green, accent3 blue,
    // accent4 orange, accent6 mint, lt2 the card grey.
    theme: { name: 'Brand', colors: { dk1: T.ink, lt1: T.surface, dk2: T.pine2, lt2: T.card, accent1: T.green, accent2: T.ink, accent3: T.blue, accent4: T.orange, accent5: T.blue, accent6: T.mint, hlink: T.green }, fonts: T.font ? { major: T.font, minor: T.font } : undefined },
    layouts: out,
  };
}

/** The first paragraph or quoted block of a quote slide is the quote; what follows is who said it. */
function quoteParts(content) {
  const src = str(content).trim();
  if (/^#{1,3}\s/.test(src)) return mdToParts(src);
  const [first, ...rest] = src.split(/\n\s*\n/);
  const said = first.split('\n').map((l) => l.replace(/^\s*>\s?/, '')).join(' ').trim();
  const bare = said && !/["\u201c\u201d\u201e\u00ab\u00bb\u300c\u300e\u2018]/.test(said);
  return mdToParts('# ' + (bare ? '\u201c' + said + '\u201d' : said) + '\n\n' + rest.join('\n\n'));
}
/** The area a look leaves for text that arranges itself, in the terms the arranger reads. */
function flowMaster(o, W, H) {
  const box = (b) => ({ x: b.x / W, y: b.y / H, w: b.w / W, h: b.h / H });
  const u = Math.min(W, H) / 100;
  return { aspect: W / H, master: { version: 1, size: { width: W, height: H }, typeScale: { title: o.headBox.fs, body: 4.3 * u }, archetypes: [{ id: 'content', placeholders: [{ role: 'title', box: box(o.headBox) }, { role: 'body', box: box(o.flow) }] }] } };
}
const SIZES = { wide: [1920, 1080], classic: [1440, 1080], square: [1080, 1080], story: [1080, 1920] };

function compute(model, theme, logos, canvas) {
  var inputs = toInputs(model);
  const look = LOOKS[str(inputs.look)] ? str(inputs.look) : '';
  const named = SIZES[str(inputs.size)] || SIZES.wide;
  // Until someone sets a size of their own the canvas reports the square the editor works on, not the deck's size.
  const own = canvas && canvas.width > 0 && canvas.height > 0 && canvas.width !== canvas.height;
  const W = own ? canvas.width : named[0];
  const H = own ? canvas.height : named[1];
  // Animation is OFF by default: an unset transition means "none" (a still deck), not "fade".
  var motion = str(inputs.transition) || 'none';
  var animOff = (motion === 'none');
  var speed = clamp(num(inputs.transitionSpeed, 0.5), 0.1, 1.5);
  var hold = clamp(num(inputs.slideDuration, 3), 0.5, 20);
  var focus = Math.round(num(inputs.focusSlide, 0));
  _loop = str(inputs.loop) || 'loop';

  var deckTheme = normScheme(inputs.theme, 'auto');
  var pageNumbers = inputs.pageNumbers !== false;   // default on
  var brandLogo = inputs.brandLogo !== false;       // default on
  var footerText = str(inputs.footerText);
  var deckFit = inputs.fitText !== false;           // default ON - long text shrinks to fit its slide
  var T = theme || THEME_FALLBACK;

  var all = Array.isArray(inputs.deck) ? inputs.deck : [];
  var rows = all.slice(0, MAX_SLIDES);
  if (all.length > MAX_SLIDES && host.log) {
    host.log('warn', 'deck-builder: slide count capped', { max: MAX_SLIDES, requested: all.length });
  }
  var n = rows.length;
  if (!n) {
    _totalDuration = 1;
    return {
      pages: [], animCss: '', rootClass: 'sl-anim', durSec: 1, slideCount: 0,
      styleVars: buildStyleVars(inputs), userCss: buildUserCss(inputs.customCss)
    };
  }

  // Timeline: slide i arrives at startS[i] over inS[i], then holds. Cover model -
  // it stays visible (covered by later slides) so there are no blank gaps.
  var inS = [], startS = [], acc = 0;
  for (var i = 0; i < n; i++) {
    inS[i] = (i === 0 && !(look && motion === 'match')) ? 0 : speed;   // the first slide is simply there, unless its parts build
    startS[i] = acc;
    acc += inS[i] + hold;
  }
  var R = acc || 1;
  var TT = f4(R);
  _totalDuration = TT;

  // The engine applies NO defaults to block sub-fields - every one is defended here.
  var pages = [];
  for (var k = 0; k < n; k++) {
    var row = rows[k] || {};
    var isFreeform = str(row.mode) === 'freeform';
    var layout = isFreeform ? 'freeform' : (SLOTS_FOR[str(row.layout)] ? str(row.layout) : 'title');

    // Scheme + chrome are shared by BOTH modes: a freeform slide still gets the
    // brand theme bg/ink and the logo/page-number furniture.
    var slideTheme = str(row.theme);
    var scheme = (slideTheme && slideTheme !== 'auto' && SCHEMES[slideTheme]) ? slideTheme : deckTheme;
    var sc = schemeColors(scheme, T);
    var bg = sc.bg, ink = sc.ink, accent = sc.accent;
    // Per-slide background override (empty = keep the scheme bg); re-pick a legible ink.
    var over = safeColor(row.bg, '');
    if (over) { bg = over; ink = pickInk(bg, T); }

    var f = furniture(bg, row, T, logos, pageNumbers, brandLogo, k, scheme);
    var page = {
      idx: k,
      layout: layout,
      isFreeform: isFreeform,
      bg: bg,
      ink: ink,
      accent: accent,
      notes: str(row.notes),
      logo: f.logo,
      showPageNo: f.showPageNo,
      pageNo: f.pageNo,
      footerText: footerText,
      // The segmented brand bar rides every content-ish slide; the hero-like layouts
      // (title, big number, main point, full bleed) stay clean, like the template.
      showBar: !(layout === 'title' || layout === 'bignum' || layout === 'mainpoint' || layout === 'section' || layout === 'quote' || layout === 'full'),
      // Which branded gallery layout this slide binds to in the .pptx (light/dark by bg).
      pptxLayout: galleryIndexFor(layout, bgIsDark(bg))
    };

    if (isFreeform) {
      page.boxes = renderBoxes(row.boxes);
      // Layout-only keys stay falsy so the template's {{#if}} chrome collapses. Fit is a
      // PER-BOX field on a freeform slide (each box owns the space it was drawn at), so the
      // slide-level flags stay off and the fit pass only sees the boxes that opted in.
      page.titleHtml = ''; page.bodyHtml = '';
      page.hasHead = false; page.hasBody = false;
      page.slots = []; page.slotCount = 0;
      page.fit = false; page.valign = '';
    } else if (layout === 'auto' && !look) {
      page.composition = compositionPage(row.content, row.arrangement, str(inputs.size));
      page.fit = false;
    } else {
      var parts = layout === 'quote' ? quoteParts(row.content) : mdToParts(row.content);
      var slots = [];
      var fields = SLOTS_FOR[layout];
      for (var s = 0; s < fields.length; s++) {
        // A slot takes media OR text: media wins when both are set; text renders as a
        // brand card well (markdown through the same renderer as freeform boxes).
        var slotUrl = refUrl(row[fields[s]]);
        var slotTxt = slotUrl ? '' : str(row['text' + (s + 1)]);
        slots.push({ n: s + 1, url: slotUrl, html: slotTxt.trim() ? mdBox(slotTxt) : '' });
      }
      page.boxes = [];
      page.titleHtml = parts.titleHtml;
      page.bodyHtml = parts.bodyHtml;
      page.hasHead = !!parts.titleHtml;
      page.hasBody = !!parts.bodyHtml;
      page.slots = slots;
      page.slotCount = slots.length;
      page.fit = slideFit(row.fit, deckFit);
      page.valign = slideValign(row.valign, layout);
      if (look) {
        const kind = KIND[layout] || 'text';
        const named = (slideTheme && slideTheme !== 'auto' && SCHEMES[slideTheme]) || deckTheme !== 'auto';
        const ground = named ? (scheme === 'auto' || scheme === 'brand' ? 'light' : scheme) : RHYTHM[look][kind] || 'light';
        const C = lookColors(ground, T, over);
        if (layout === 'auto') parts = { titleHtml: parts.titleHtml, bodyHtml: '' };
        const design = designPage(look, layout, parts, slots, row, { idx: k, T: T }, W, H, (k + 1) / n, C, logos, brandLogo, pageNumbers, footerText, scheme === 'accent');
        if (layout === 'auto') {
          page.composition = compositionPage(row.content, row.arrangement, '', flowMaster(design, W, H));
          page.composition.title = '';
        }
        Object.assign(page, { design: design, bg: design.ground, ink: design.ink, accent: design.accent, fit: false, valign: '', logo: null, showPageNo: false, footerText: '', showBar: false, pptxLayout: galleryIndexFor(layout, bgIsDark(design.ground)) });
      }
    }
    if (motion !== 'none') page.arrives = motion === 'cut' ? 'cut' : motion === 'slide' ? 'slide' : motion === 'match' && page.design ? 'match' : 'fade';
    if (page.design && motion === 'match') {
      page.design.texts.forEach(function (t, i) { t.anim = JSON.stringify({ enter: t.role === 'body' || t.role === 'slot' ? 'fade' : 'slide-up', enterMs: 500, delayMs: 200 + i * 150 }); });
    }
    pages.push(page);
  }

  // "Pause on slide" freezes the preview on one slide. With animation OFF (the default) the
  // preview NEVER auto-plays: an unfocused deck rests on the first slide, static. With a
  // transition chosen, an unfocused deck plays (opt-in); the editor filmstrip sets focusSlide
  // per active slide, so the editing surface stays still either way.
  var focusIdx = (focus > 0) ? clamp(focus - 1, 0, n - 1) : (animOff ? 0 : -1);

  // The returned keys (pages/animCss/rootClass/durSec/slideCount) must never collide
  // with an input id - a match would overwrite that INPUT instead of landing in
  // extras. The blocks input is `deck` precisely so `pages` stays free.
  return {
    pages: pages,
    activeSlide: focusIdx,
    deckLook: look,
    animCss: look && motion === 'match' ? buildLookCss(pages, startS, inS, R, TT, _loop, focusIdx) : buildAnimCss(n, startS, inS, R, TT, motion, _loop, focusIdx),
    // Animation off (default) OR a slide focused → the resting preview is STILL (sl-frozen).
    // Only an explicit transition + no focus lets the preview auto-play. Video export forces
    // sl-anim in beforeExport regardless, so exports still animate when a transition is set.
    rootClass: (animOff || focusIdx >= 0) ? 'sl-frozen' : 'sl-anim',
    durSec: TT,
    slideCount: n,
    // The "Style" section: per-element size/weight custom properties on the root, and
    // the raw-CSS <style> the template emits (wrapped + scoped). Keys chosen NOT to
    // collide with any input id (the CSS box is the `customCss` input), so both land in
    // template extras rather than overwriting an input.
    styleVars: buildStyleVars(inputs),
    userCss: buildUserCss(inputs.customCss),
    // The brand-bar + card-well hues as custom properties for the furniture CSS.
    barVars: '--sl-mint:' + T.mint + ';--sl-blue:' + T.blue + ';--sl-orange:' + T.orange + ';--sl-green:' + T.green + ';--sl-card:' + T.card + ';--sl-card-ink:' + T.ink + ';',
    // The branded layout gallery + brand theme the .pptx export attaches (see
    // buildPptxLayouts). Key chosen NOT to collide with any input id.
    pptxLayouts: safeJson(buildPptxLayouts(T, logos, footerText, pageNumbers, brandLogo))
  };
}

// onInit is async: resolve the brand tokens + logo assets once, cache them, and
// reuse across the (synchronous) onInput re-renders as the user edits.
async function onInit(ctx) {
  _slideMaster = await readCompositionMaster();
  _theme = await readBrandTheme();
  _logos = await resolveLogos();
  return compute(ctx.model, _theme, _logos, ctx.canvasSize);
}
function onInput(ctx) {
  // A theme, colourway or design system change arrives as '__tokens': read the colours and marks again.
  if (ctx.id === '__tokens') return onInit(ctx);
  return compute(ctx.model, _theme || THEME_FALLBACK, _logos, ctx.canvasSize);
}

// ── export ───────────────────────────────────────────────────────────────────

/**
 * Register the deterministic export frame clock.
 *
 * The capture loop re-serialises the whole node once per frame and hands frame()
 * a normalised time t - but it only USES that t when a <canvas> inside the node
 * carries __lollyFrameRender. Without one, capture happens at serialisation speed
 * while the encoder replays at a fixed fps, so the authored "seconds per slide" and
 * "transition length" are simply ignored and the clip drifts. So we seek the deck
 * ourselves: pause every animation and pin it to t's exact millisecond. A PAUSED
 * animation has a stable computed style, which is what the serialiser copies onto
 * its clone - more reliable than sampling a live, mid-flight phase.
 *
 * Degrades to the wall-clock path both ways. Without Web Animations there is no
 * clock at all (frame() falls back to real-time capture - digi-ad's shipping
 * behaviour), and if the seek ever throws mid-capture the animations are simply
 * left running, which is the same fallback. The CSS timeline stays the single
 * source of truth either way; the clock only ever reads it.
 */
function armFrameClock(root) {
  var canvas = root.querySelector('[data-slide-clock]');
  if (!canvas || typeof root.getAnimations !== 'function') return;
  _clock = canvas;
  canvas.__lollyFrameRender = function (t) {
    try {
      var ms = t * _clipMs;
      var anims = root.getAnimations({ subtree: true });
      for (var i = 0; i < anims.length; i++) {
        anims[i].pause();
        anims[i].currentTime = ms;
      }
    } catch (e) {
      // Leave them running - the frame captures the wall-clock phase instead.
    }
  };
}

function beforeExport(ctx) {
  // A gallery cover exports one slide, so the node is inside the deck rather than around it.
  var root = ctx.node && ctx.node.querySelector && (ctx.node.querySelector('.slides') || (ctx.node.closest && ctx.node.closest('.slides')));
  if (!root) return;
  var EventCtor = root.ownerDocument && root.ownerDocument.defaultView && root.ownerDocument.defaultView.CustomEvent;
  if (EventCtor) root.dispatchEvent(new EventCtor('lolly:deck-fit', { detail: { all: true } }));
  if (root.querySelector('.sl-l-auto [data-overflow="true"]')) throw new Error('Some slide text does not fit. Shorten the text, choose another layout or split the slide before exporting.');
  _savedClass = root.className;
  var fmt = ctx.format;

  if (PAGED[fmt]) {
    // Every stacked slide opaque + motionless, or pptx emits blank slides.
    root.classList.remove('sl-anim', 'sl-frozen');
    root.classList.add('sl-static');
    return;
  }
  if (!CLIP[fmt]) return;

  // Exports always play, even when the preview is frozen on a slide for editing.
  root.classList.remove('sl-static', 'sl-frozen');
  root.classList.add('sl-anim');
  // Deterministic restart at t=0: freeze (animation:none) → reflow → unfreeze →
  // reflow re-arms the named animations from the start, so the clip opens cleanly.
  root.classList.add('sl-restart'); void root.offsetWidth;
  root.classList.remove('sl-restart'); void root.offsetWidth;

  ctx.opts.wait = 0;                  // the animation is already running
  // The timeline IS the clip length - but the bridge truncates past 600 frames with
  // only a warning, so clamp the seconds ourselves and say so. gif encodes at its
  // own fixed rate; video honours the export bar's fps, and animated WebP does up to 30.
  var asked = ctx.opts.fps > 0 ? ctx.opts.fps : 0;
  var fps = (fmt === 'gif') ? GIF_FPS : (fmt === 'webp-anim') ? Math.min(30, Math.max(2, Math.round(asked || GIF_FPS))) : (asked || 24);
  var cap = Math.floor(MAX_FRAMES / fps);
  var clip = Math.min(_totalDuration, cap);
  ctx.opts.duration = clip;
  if (cap < _totalDuration && host.log) {
    host.log('warn', 'slides: clip clamped to ' + cap + 's of a ' + _totalDuration +
      's deck (the exporter\'s 600-frame ceiling) - shorten the deck, or drop "Seconds per slide", to fit it all in.');
  }
  // Loop count (gifenc repeat semantics: -1 once, 0 forever).
  ctx.opts.repeat = (_loop === 'once') ? -1 : 0;

  // The clock seeks across the CLIP, not the whole timeline: when the deck is longer
  // than the ceiling the clip is truncated at its authored speed, rather than the
  // whole deck being silently squeezed into the frames that fit.
  _clipMs = clip * 1000;
  armFrameClock(root);
}

function afterExport(ctx) {
  if (_clock) {
    try { delete _clock.__lollyFrameRender; } catch (e) { _clock.__lollyFrameRender = undefined; }
    _clock = null;
  }
  var root = ctx.node && ctx.node.querySelector && (ctx.node.querySelector('.slides') || (ctx.node.closest && ctx.node.closest('.slides')));
  if (root) {
    if (_savedClass != null) root.className = _savedClass;
    // The frame clock left every animation paused on the last captured frame, and
    // restoring a class the export never changed wouldn't re-arm them. Destroy and
    // rebuild them with the same reflow toggle, so the preview is handed back playing.
    root.classList.add('sl-restart'); void root.offsetWidth;
    root.classList.remove('sl-restart'); void root.offsetWidth;
  }
  _savedClass = null;
}
