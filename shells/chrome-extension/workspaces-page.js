// SPDX-License-Identifier: MPL-2.0
const form = document.getElementById('add');
const address = document.getElementById('address');
const submit = document.getElementById('submit');
const status = document.getElementById('status');
const list = document.getElementById('list');

function row(origin, builtIn) {
  const item = document.createElement('li');
  const name = document.createElement('span');
  name.textContent = origin;
  item.append(name);
  if (builtIn) {
    const note = document.createElement('small');
    note.textContent = 'Built in';
    item.append(note);
    return item;
  }
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove';
  remove.setAttribute('aria-label', `Remove ${origin}`);
  remove.addEventListener('click', () => {
    remove.disabled = true;
    void send({ type: 'lolly-workspaces/remove', origin }, `Removed ${origin}.`);
  });
  item.append(remove);
  return item;
}

async function send(message, done = '') {
  try {
    const reply = await chrome.runtime.sendMessage(message);
    if (!reply?.ok) throw new Error(reply?.error || 'The extension did not answer. Try again.');
    list.replaceChildren(...reply.builtIn.map(origin => row(origin, true)), ...reply.workspaces.map(origin => row(origin, false)));
    status.textContent = done;
    return true;
  } catch (error) {
    status.textContent = String(error.message);
    return false;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!event.isTrusted || submit.disabled) return;
  let origin;
  try { origin = workspaceOrigin(address.value); }
  catch (error) { status.textContent = error.message; address.focus(); return; }
  submit.disabled = true;
  // Chrome shows its site access prompt only straight from the click.
  chrome.permissions.request({ origins: [workspacePermission(origin)] }, (granted) => {
    const failed = chrome.runtime.lastError?.message;
    if (!granted || failed) {
      status.textContent = failed || `Chrome did not grant access to ${origin}. Nothing was added.`;
      submit.disabled = false;
      return;
    }
    void send({ type: 'lolly-workspaces/add', origin }, `Added ${origin}. Reload your Lolly tab to start using the extension there.`)
      .then((added) => { if (added) address.value = ''; submit.disabled = false; });
  });
});

address.value = new URL(location.href).searchParams.get('origin') ?? '';
void send({ type: 'lolly-workspaces/list' });
