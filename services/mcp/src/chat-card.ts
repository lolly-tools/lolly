// SPDX-License-Identifier: MPL-2.0
export const cardResource = {
  uri: 'ui://lolly/chat-edit.html',
  mimeType: 'text/html;profile=mcp-app',
  text: String.raw`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Edit in Lolly</title>
<style>
:root{color-scheme:light dark;font:15px system-ui}
body{display:flex;align-items:center;gap:1rem;flex-wrap:wrap;margin:1rem}
img{width:min(42vw,180px);background:white;border-radius:6px}
main{flex:1;min-width:min(100%,190px)}
label{display:grid;gap:.3rem;margin-bottom:.7rem}
input,select,button{font:inherit;box-sizing:border-box;min-width:0;padding:.4rem}
input[type=color]{width:100%;height:2.5rem}
p{font-size:.88rem}
</style>
<img hidden alt="Latest successful Lolly preview">
<main><form></form><button hidden>Preview</button><p aria-live="polite">Waiting for preview</p>
<a hidden target="_blank" rel="noopener noreferrer">Open in Lolly</a></main>
<script>
const get = s => document.querySelector(s);
const form = get('form'), statusLine = get('p'), preview = get('img'), link = get('a'), button = get('button');
let draft, timer, sequence = 0, flight, pending = {}, ready = false, revision = -1;
let canOpen = false;
link.onclick = event => {
  if (!canOpen) return;
  event.preventDefault();
  send('ui/open-link', {url:link.href}, 'open');
};
const send = (method, params, id) => parent.postMessage({jsonrpc:'2.0', method, params, id}, '*');
function flush() {
  if (flight || !ready || !Object.keys(pending).length) return;
  ready = false;
  flight = sequence;
  send('tools/call', {name:'lolly_chat_edit', arguments:{draftId:draft, patch:pending}}, flight);
  pending = {};
  statusLine.textContent = 'Updating preview';
}
function queue() {
  clearTimeout(timer);
  ready = true;
  flush();
}
form.onsubmit = event => { event.preventDefault(); queue(); };
button.onclick = queue;
function display(result) {
  const data = result?.structuredContent;
  if (!data || result.isError) {
    statusLine.textContent = preview.hidden ? 'Preview unavailable.' : 'Update failed. Showing the last good preview.';
    return;
  }
  if (data.draftId === draft && data.revision < revision) return;
  draft = data.draftId;
  revision = data.revision;
  const image = result.content.find(c => c.type === 'image' && c.mimeType === 'image/png');
  if (image) {
    preview.src = 'data:image/png;base64,' + image.data;
    preview.hidden = false;
  } else preview.hidden = true;
  if (/^https?:\/\//i.test(data.openUrl)) { link.href = data.openUrl; link.hidden = false; }
  button.hidden = !data.explicitPreview;
  const focus = document.activeElement?.name;
  form.replaceChildren();
  for (const f of data.controls.slice(0,2)) {
    const label = document.createElement('label');
    label.textContent = f.label;
    const input = document.createElement(f.type === 'select' ? 'select' : 'input');
    if (f.type === 'select') for (const o of f.options) input.add(new Option(o.label, o.value));
    else input.type = f.type === 'boolean' ? 'checkbox' : f.type;
    input.name = f.id;
    for (const k of ['required','pattern','min','max','step','maxLength']) if (f[k] != null) input[k] = f[k];
    if (input.type === 'checkbox') input.checked = f.value;
    else input.value = f.value;
    input.oninput = () => {
      sequence++;
      ready = false;
      clearTimeout(timer);
      pending[f.id] = input.type === 'checkbox' ? input.checked : input.type === 'number' ? input.valueAsNumber : input.value;
      statusLine.textContent = 'Changes pending';
      if (button.hidden) timer = setTimeout(queue, 300);
    };
    label.append(input);
    form.append(label);
    if (focus === f.id) input.focus();
  }
  statusLine.textContent = image ? 'Latest preview ready' : 'Values updated';
}
window.addEventListener('message', event => {
  if (event.source !== parent || event.data?.jsonrpc !== '2.0') return;
  const msg = event.data;
  if (msg.id === 'init') {
    canOpen = !!msg.result?.hostCapabilities?.openLinks;
    send('ui/notifications/initialized', {});
  }
  else if (msg.method === 'ui/notifications/tool-result') {
    if (!flight && !Object.keys(pending).length) display(msg.params);
  } else if (!msg.method && flight && msg.id === flight) {
    if (flight === sequence) display(msg.result);
    flight = undefined;
    flush();
  }
});
send('ui/initialize', {protocolVersion:'2026-01-26',appInfo:{name:'Lolly',version:'1.0.0'},appCapabilities:{}}, 'init');
</script></html>`,
};
