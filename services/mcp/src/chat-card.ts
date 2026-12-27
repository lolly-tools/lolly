// SPDX-License-Identifier: MPL-2.0
/**
 * Self-contained MCP Apps HTML card renderers (`ui://lolly/chat-edit.html` and
 * `ui://lolly/card.html`, plan 448). Default-deny CSP, zero remote fetches,
 * zero innerHTML sinks, hostContext theming, autoResize, focus preservation,
 * and allowlisted model context updates.
 */

import { findingLine } from '@lolly-tools/node-shell/verdict-report';
import { intentRows } from './cards.ts';

export const DEFAULT_DENY_CSP = {
  connectDomains: [] as string[],
  resourceDomains: [] as string[],
  frameDomains: [] as string[],
  baseUriDomains: [] as string[],
};

export const UI_META = {
  ui: {
    csp: DEFAULT_DENY_CSP,
    permissions: {},
  },
};

const STYLE = `
:root{color-scheme:light dark;--bg:Canvas;--fg:CanvasText;--muted:GrayText;--line:color-mix(in srgb,CanvasText 16%,transparent);--soft:color-mix(in srgb,CanvasText 6%,transparent);--accent:#008657;font:14px/1.4 var(--font-sans,system-ui,-apple-system,sans-serif)}
*{box-sizing:border-box}
:root[data-theme=dark]{color-scheme:dark}
:root[data-theme=light]{color-scheme:light}
body{margin:0;padding:12px;background:var(--bg);color:var(--fg);display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;overflow-wrap:anywhere}
img{width:min(42vw,180px);max-width:100%;height:auto;background:#fff;border:1px solid var(--line);border-radius:8px;flex:none}
main{flex:1 1 190px;min-width:0;display:flex;flex-direction:column;gap:8px}
form{display:flex;flex-direction:column;gap:8px;margin:0}
label,.field{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;font-weight:550;font-size:13px}
input,textarea,select,button{font:inherit;min-width:0;min-height:36px;padding:6px 8px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}
input[type=color]{width:100%;height:38px;padding:2px}
input[type=checkbox]{min-height:20px;width:20px;justify-self:start}
button{cursor:pointer;background:var(--soft);font-weight:550;max-width:100%;overflow-wrap:anywhere}
button:disabled{opacity:.55;cursor:not-allowed}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.swatches{display:flex;flex-wrap:wrap;gap:6px}
.sw{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:3px 8px;font-size:12px;border-radius:999px}
.sw[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.dot{width:12px;height:12px;border-radius:999px;border:1px solid var(--line);flex:none}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.notices{margin:0;padding-left:16px;font-size:12px}
.notices li.warn{color:light-dark(#935700,#ffc56b)}
.notices li.error{color:light-dark(#b42318,#ffaaa1)}
.facts{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 10px;font-size:12px}
.facts dt{color:var(--muted)}
.facts dd{margin:0;overflow-wrap:anywhere}
@media (max-width:280px){.facts{grid-template-columns:minmax(0,1fr)}.facts dd{margin-bottom:5px}}
.voice{margin:0;font-weight:550}
.status{margin:0;font-size:12px;color:var(--muted)}
a{color:light-dark(var(--accent),#74e0bf);font-size:13px;font-weight:550;text-decoration:none}
a:hover{text-decoration:underline}
details{font-size:12px}
summary{cursor:pointer;color:var(--accent);padding:2px 0}
@media (pointer:coarse){button,input,textarea,select,.sw,a,summary{min-width:44px;min-height:44px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const SHARED_HELPERS = `
const get = s => document.querySelector(s);
const mk = (tag, cls, txt) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt !== undefined) n.textContent = String(txt);
  return n;
};
const safeHttp = u => {
  try {
    const p = new URL(u);
    return (p.protocol === 'https:' || p.protocol === 'http:') && !p.username && !p.password;
  } catch { return false; }
};
const send = (method, params, id) => parent.postMessage({ jsonrpc: '2.0', method, params, ...(id !== undefined ? { id } : {}) }, '*');
const VAR_ALLOW = {
  '--color-background-primary': '--bg',
  '--color-text-primary': '--fg',
  '--color-border-primary': '--line',
  '--color-background-secondary': '--soft',
  '--font-sans': '--font-sans',
};
function applyHost(ctx) {
  if (!ctx || typeof ctx !== 'object') return;
  if (ctx.theme === 'dark' || ctx.theme === 'light') document.documentElement.dataset.theme = ctx.theme;
  const vars = ctx.styles && ctx.styles.variables;
  if (vars && typeof vars === 'object') {
    for (const [k, target] of Object.entries(VAR_ALLOW)) {
      if (typeof vars[k] === 'string' && vars[k].length < 120) document.documentElement.style.setProperty(target, vars[k]);
    }
  }
}
function wireResize() {
  if (typeof ResizeObserver === 'undefined') return;
  let lastH = 0;
  const obs = new ResizeObserver(() => {
    const h = Math.min(640, Math.max(80, Math.ceil(document.body.scrollHeight)));
    if (h !== lastH) { lastH = h; send('ui/notifications/size-changed', { height: h }); }
  });
  obs.observe(document.body);
}
`;

const CHAT_CARD_HTML = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Edit in Lolly</title>
<style>${STYLE}</style>
<img hidden alt="Latest successful Lolly preview">
<main><form></form><button hidden type="button" data-preview>Preview</button><ul class="notices" hidden></ul><div class="row" data-bar></div><p class="status" aria-live="polite">Waiting for preview</p>
<a hidden target="_blank" rel="noopener noreferrer">Open in Lolly</a></main>
<script>
${SHARED_HELPERS}
const form = get('form'), statusLine = get('.status'), preview = get('img'), link = get('a'), button = get('[data-preview]'), notices = get('.notices'), bar = get('[data-bar]');
let draft, timer, sequence = 0, flight, pending = {}, ready = false, revision = -1, toolId = 'qr-code', lastChanged = [];
let canOpen = false, sending, retry = false;
let newer, conflict = false, reading = false;
function validDraft(data) {
  return data && typeof data.draftId === 'string' && data.draftId && Number.isSafeInteger(data.revision)
    && data.revision >= 0 && Array.isArray(data.controls) && data.controls.length <= 4
    && data.controls.every(f => f && typeof f.id === 'string' && typeof f.label === 'string'
      && ['text','longtext','url','color','select','number','boolean'].includes(f.type)
      && (f.options == null || (Array.isArray(f.options) && f.options.every(o => o && o.value != null)))
      && (f.palette == null || (Array.isArray(f.palette) && f.palette.every(p => p && typeof p.value === 'string'))))
    && (data.notices == null || (Array.isArray(data.notices) && data.notices.every(n => n && typeof n.message === 'string')));
}
function syncActions() {
  const busy = !!flight || conflict || Object.keys(pending).length > 0;
  const undo = bar.querySelector('[data-undo]');
  if (undo) {
    undo.disabled = busy;
    undo.title = busy ? 'Wait for preview before undoing' : '';
  }
  const reload = bar.querySelector('[data-reload]');
  if (reload) reload.disabled = !!flight;
  button.disabled = !!flight || conflict || !Object.keys(pending).length;
  link.hidden = busy || !link.hasAttribute('href');
}
link.onclick = event => {
  if (!canOpen) return;
  event.preventDefault();
  send('ui/open-link', { url: link.href }, 'open');
};
function reportContext(status) {
  send('ui/update-model-context', { content: [{ type: 'text', text: JSON.stringify({ toolId, draftId: draft, revision, status, changedFieldIds: lastChanged }) }] });
}
function flush(extra) {
  if (flight || conflict || (extra && Object.keys(pending).length)) return;
  const args = extra || (ready && Object.keys(pending).length ? { draftId: draft, patch: pending } : null);
  if (!args) return;
  if (!extra) { lastChanged = Object.keys(pending); pending = {}; ready = false; }
  sending = args.patch;
  flight = ++sequence;
  args.revision = revision;
  syncActions();
  send('tools/call', { name: 'lolly_chat_edit', arguments: args }, flight);
  statusLine.textContent = 'Updating preview';
}
function queue() {
  clearTimeout(timer);
  ready = true;
  flush();
}
form.onsubmit = event => { event.preventDefault(); queue(); };
button.onclick = queue;
function scheduleEdit(id, val) {
  sequence++;
  ready = false;
  clearTimeout(timer);
  pending[id] = val;
  syncActions();
  if (conflict) {
    if (!reading) showConflict();
    return;
  }
  statusLine.textContent = 'Changes pending';
  if (button.hidden || retry) timer = setTimeout(queue, 300);
}
function showConflict() {
  clearTimeout(timer);
  ready = false;
  conflict = true;
  const dirty = Object.keys(pending).length > 0;
  statusLine.textContent = dirty ? 'Draft changed elsewhere. Your edits are still in the form.' : 'Draft changed elsewhere.';
  const reload = bar.querySelector('[data-reload]') || mk('button');
  reload.textContent = dirty ? 'Discard edits and reload' : 'Reload draft';
  reload.type = 'button';
  reload.dataset.reload = '';
  reload.onclick = () => {
    if (flight) return;
    if (newer) { acceptLatest(newer); return; }
    reading = true;
    flight = ++sequence;
    syncActions();
    statusLine.textContent = 'Reloading draft';
    send('tools/call', { name: 'lolly_chat_edit', arguments: { draftId: draft } }, flight);
  };
  if (!reload.isConnected) bar.append(reload);
  syncActions();
}
function acceptLatest(result) {
  clearTimeout(timer);
  flight = sending = newer = undefined;
  pending = {};
  conflict = reading = ready = false;
  lastChanged = [];
  display(result);
}
function display(result) {
  const data = result && result.structuredContent;
  if (!validDraft(data) || result.isError) {
    const reason = Array.isArray(result?.content) && result.content.find(c => c?.type === 'text')?.text;
    statusLine.textContent = (preview.hidden ? 'Preview unavailable.' : 'Update failed. Showing the last good preview.') + (reason ? ' ' + reason : '');
    reportContext('failed');
    return;
  }
  if (data.draftId === draft && data.revision < revision) return;
  draft = data.draftId;
  revision = data.revision;
  if (typeof data.toolId === 'string') toolId = data.toolId;
  const image = Array.isArray(result.content) && result.content.find(c => c?.type === 'image' && c.mimeType === 'image/png');
  if (image) {
    preview.src = 'data:image/png;base64,' + image.data;
    preview.hidden = false;
  } else preview.hidden = true;
  link.removeAttribute('href');
  if (typeof data.openUrl === 'string' && safeHttp(data.openUrl)) link.href = data.openUrl;
  retry = false;
  button.hidden = !data.explicitPreview;
  const active = document.activeElement;
  const focus = active && active.name;
  const swatch = active?.dataset?.swatch;
  let restore;
  const selStart = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
  const selEnd = active && typeof active.selectionEnd === 'number' ? active.selectionEnd : null;
  form.replaceChildren();
  for (const f of (data.controls || []).slice(0, 4)) {
    const label = f.type === 'color' ? mk('div', 'field', f.label) : mk('label', '', f.label);
    if (f.type === 'color' && Array.isArray(f.palette) && f.palette.length) {
      const swRow = mk('div', 'swatches');
      swRow.setAttribute('role', 'group');
      swRow.setAttribute('aria-label', f.label);
      for (const p of f.palette.slice(0, 8)) {
        const b = mk('button', 'sw');
        b.type = 'button';
        b.dataset.swatch = f.id + ':' + p.value;
        if (swatch === b.dataset.swatch) restore = b;
        b.setAttribute('aria-pressed', String(String(f.value || '').toLowerCase() === String(p.value || '').toLowerCase()));
        const dot = mk('span', 'dot');
        if (/^#[0-9a-f]{6}$/i.test(p.value)) dot.style.background = p.value;
        b.append(dot, mk('span', '', p.name));
        b.onclick = () => {
          scheduleEdit(f.id, p.value);
          for (const other of swRow.children) other.setAttribute('aria-pressed', String(other === b));
          const input = label.querySelector('input');
          if (input) input.value = p.value;
          if (button.hidden) queue();
        };
        swRow.append(b);
      }
      label.append(swRow);
    }
    if (f.type === 'color' && f.brandOnly && !f.palette?.length) {
      label.append(mk('span', 'status', 'No approved swatches available.'));
    }
    if (f.type !== 'color' || !f.brandOnly) {
      const input = document.createElement(f.type === 'select' ? 'select' : f.type === 'longtext' ? 'textarea' : 'input');
      input.setAttribute('aria-label', f.label);
      if (f.type === 'select') for (const o of (f.options || [])) input.add(new Option(o.label, o.value));
      else if (f.type !== 'longtext') input.type = f.type === 'boolean' ? 'checkbox' : f.type;
      input.name = f.id;
      if (f.type === 'text' || f.type === 'longtext') input.dir = 'auto';
      for (const k of ['required', 'pattern', 'min', 'max', 'step', 'maxLength']) if (f[k] != null) input[k] = f[k];
      if (input.type === 'checkbox') input.checked = !!f.value;
      else input.value = f.value ?? '';
      input.oncompositionstart = () => { clearTimeout(timer); ready = false; };
      input.oncompositionend = () => scheduleEdit(f.id, input.value);
      input.oninput = event => {
        const v = input.type === 'checkbox' ? input.checked : input.type === 'number' ? input.valueAsNumber : input.value;
        scheduleEdit(f.id, v);
        if (event.isComposing) clearTimeout(timer);
      };
      label.append(input);
      if (focus === f.id) restore = input;
    }
    form.append(label);
  }
  if (restore) {
    restore.focus({ preventScroll: true });
    if (selStart !== null && selEnd !== null && restore.setSelectionRange) restore.setSelectionRange(selStart, selEnd);
  } else if (focus || swatch) {
    form.querySelector('input,select,textarea,button')?.focus();
  }
  notices.replaceChildren();
  const list = Array.isArray(data.notices) ? data.notices.slice(0, 5) : [];
  for (const n of list) notices.append(mk('li', n.severity || 'info', n.message));
  notices.hidden = !list.length;
  bar.replaceChildren();
  if (data.canUndo) {
    const ub = mk('button', '', 'Undo');
    ub.type = 'button';
    ub.dataset.undo = '';
    ub.onclick = () => { lastChanged = []; flush({ draftId: draft, undo: true }); };
    bar.append(ub);
  }
  syncActions();
  if (list.length) statusLine.textContent = image ? 'Check preview warnings' : 'Check draft warnings';
  else statusLine.textContent = image ? 'Latest preview ready' : 'Values updated';
  reportContext('complete');
}
window.addEventListener('message', event => {
  if (event.source !== parent || !event.data || event.data.jsonrpc !== '2.0') return;
  const msg = event.data;
  if (msg.id === 'init') {
    canOpen = !!(msg.result && msg.result.hostCapabilities && msg.result.hostCapabilities.openLinks);
    applyHost(msg.result && msg.result.hostContext);
    wireResize();
    send('ui/notifications/initialized', {});
  } else if (msg.method === 'ui/notifications/host-context-changed') {
    applyHost(msg.params);
  } else if (msg.method === 'ui/notifications/tool-result') {
    const incoming = msg.params?.structuredContent;
    if (!validDraft(incoming) || msg.params.isError) {
      if (!flight && !conflict) display(msg.params);
      return;
    }
    if (incoming.draftId !== draft) return acceptLatest(msg.params);
    if (incoming.revision < revision || (newer && incoming.revision <= newer.structuredContent.revision)) return;
    if (!flight && !Object.keys(pending).length) return acceptLatest(msg.params);
    if (incoming.revision === revision) return;
    newer = msg.params;
    if (!flight) showConflict();
  } else if (!msg.method && flight && msg.id === flight) {
    flight = undefined;
    const ack = msg.result?.structuredContent;
    const ok = validDraft(ack) && !msg.result.isError && ack.draftId === draft && ack.revision >= revision;
    if (reading) {
      reading = false;
      if (ok && (!newer || newer.structuredContent.revision < ack.revision)) newer = msg.result;
      if (newer && sequence === msg.id) return acceptLatest(newer);
      showConflict();
      if (!newer) statusLine.textContent = 'Reload failed. The form is unchanged.';
      return;
    }
    if (!ok) {
      pending = { ...sending, ...pending };
      if (newer || msg.result?._meta?.['lolly.tools/draftChanged']) return showConflict();
      ready = false;
      clearTimeout(timer);
      if (sending) { retry = retry || button.hidden; button.hidden = false; }
      syncActions();
      display(msg.result?.isError ? msg.result : null);
    } else {
      revision = ack.revision;
      if (newer && newer.structuredContent.revision > revision) {
        if (Object.keys(pending).length) return showConflict();
        return acceptLatest(newer);
      }
      newer = undefined;
      if (!Object.keys(pending).length) display(msg.result);
      else {
        statusLine.textContent = 'Changes pending';
        syncActions();
        flush();
      }
    }
  }
});
send('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'Lolly', version: '1.0.0' }, appCapabilities: {} }, 'init');
</script></html>`;

const RESULT_CARD_HTML = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lolly Result</title>
<style>${STYLE}</style>
<main id="root" aria-live="polite"><p class="status">Waiting for result</p></main>
<script>
${SHARED_HELPERS}
const describeFinding = ${findingLine.toString()};
const projectIntent = ${intentRows.toString()};
const root = get('#root');
function addFacts(target, rows) {
  if (!rows.length) return;
  const dl = mk('dl', 'facts');
  for (const r of rows) {
    dl.append(mk('dt', '', r[0]), mk('dd', '', r[2] ? '\u201c' + r[1] + '\u201d' : r[1]));
  }
  target.append(dl);
}
function addNotices(target, items) {
  if (!items.length) return;
  const ul = mk('ul', 'notices');
  for (const n of items) ul.append(mk('li', n.severity || 'info', n.untrusted ? '\u201c' + n.message + '\u201d' : n.message));
  target.append(ul);
}
function buildCard(data) {
  root.replaceChildren();
  if (!data || typeof data !== 'object') { root.append(mk('p', 'status', 'No result.')); return; }
  if (data.error && data.error.message) {
    root.append(mk('p', 'voice', 'Blocked: ' + data.error.code), mk('p', 'status', data.error.message));
    return;
  }
  if (data.format === 'lolly-intent-resolution' || Array.isArray(data.surfaces)) {
    try {
      const { rows, gaps, defaults } = projectIntent(data);
      root.append(mk('p', 'voice', 'Intent: ' + (data.outcome || 'unknown')));
      addFacts(root, rows.slice(0, 4));
      addNotices(root, gaps.slice(0, 3));
      if (rows.length > 4 || defaults.length || gaps.length > 3) {
        const d = mk('details'); d.append(mk('summary', '', 'Details'));
        addFacts(d, rows.slice(4));
        addNotices(d, gaps.slice(3).concat(defaults));
        root.append(d);
      }
    } catch {
      root.replaceChildren(mk('p', 'status', 'Check the original intent result for missing fields.'));
    }
    return;
  }
  if (data.format === 'lolly-check' || Array.isArray(data.findings) && typeof data.exitCode === 'number') {
    const findings = Array.isArray(data.findings) ? data.findings : [];
    const fams = data.families && typeof data.families === 'object' ? Object.entries(data.families).map(([k, v]) => [k, v.state || String(v)]) : [];
    fams.sort((a, b) => Number(b[1] === 'unavailable') - Number(a[1] === 'unavailable'));
    root.append(mk('p', 'voice', 'Check exit ' + data.exitCode + ' (' + findings.length + ' findings)'));
    addFacts(root, fams.slice(0, 4));
    addNotices(root, findings.slice(0, 3).map(f => ({ severity: f.severity === 'error' ? 'error' : f.severity === 'warn' ? 'warn' : 'info', message: (f.layerId ? f.layerId + ': ' : '') + f.message })));
    if (findings.length > 3 || fams.length > 4) {
      const d = mk('details'); d.append(mk('summary', '', 'Details'));
      addFacts(d, fams.slice(4));
      addNotices(d, findings.slice(3, 24).map(f => ({ severity: f.severity === 'error' ? 'error' : f.severity === 'warn' ? 'warn' : 'info', message: (f.layerId ? f.layerId + ': ' : '') + f.message })));
      root.append(d);
    }
    return;
  }
  if (data.verdict && Array.isArray(data.findings)) {
    const rows = [['Verdict', String(data.verdict)]];
    const prompt = data.report && data.report.intent && data.report.intent.prompt;
    if (typeof prompt === 'string' && prompt) rows.push(['Recorded prompt (data)', prompt, true]);
    root.append(mk('p', 'voice', 'Verify: ' + String(data.verdict)));
    addFacts(root, rows);
    const items = data.findings.map(f => ({ severity: f.tone === 'bad' ? 'error' : f.tone === 'warn' ? 'warn' : 'info', message: f.word ? describeFinding(f) : (f.label || f.id || 'Check') + ': ' + (f.summary || f.value || f.state || '') }));
    addNotices(root, items.slice(0, 3));
    if (items.length > 3) {
      const d = mk('details'); d.append(mk('summary', '', 'Details'));
      addNotices(d, items.slice(3));
      root.append(d);
    }
    return;
  }
  root.append(mk('p', 'status', 'Result ready.'));
}
window.addEventListener('message', event => {
  if (event.source !== parent || !event.data || event.data.jsonrpc !== '2.0') return;
  const msg = event.data;
  if (msg.id === 'init') {
    applyHost(msg.result && msg.result.hostContext);
    wireResize();
    send('ui/notifications/initialized', {});
  } else if (msg.method === 'ui/notifications/host-context-changed') {
    applyHost(msg.params);
  } else if (msg.method === 'ui/notifications/tool-result') {
    buildCard(msg.params && msg.params.structuredContent);
  }
});
send('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'Lolly', version: '1.0.0' }, appCapabilities: {} }, 'init');
</script></html>`;

export const cardResource = {
  uri: 'ui://lolly/chat-edit.html',
  mimeType: 'text/html;profile=mcp-app',
  _meta: UI_META,
  text: CHAT_CARD_HTML,
};

export const resultCardResource = {
  uri: 'ui://lolly/card.html',
  mimeType: 'text/html;profile=mcp-app',
  _meta: UI_META,
  text: RESULT_CARD_HTML,
};
