// SPDX-License-Identifier: MPL-2.0
import { raster, fieldProblem, imageTypes, scopedChanges, type GuidedRequest } from '../lib/guided-sharing.ts';
import { tRaw } from '../i18n.ts';

import '../styles/parts/guided-sharing.css';

export function line(tag: string, text: string) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

async function readPhoto(file: File, width = 0, height = 0) {
  if (file.size > 2097152) throw new Error();
  const reader = new FileReader();
  const src = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = src;
  await image.decode();
  if (image.naturalWidth < width || image.naturalHeight < height) throw new Error();
  return src;
}

function show(slot: HTMLElement, name: string, value: string, image: boolean) {
  if (!image) { slot.textContent = value; return; }
  if (!raster(value)) { slot.textContent = tRaw('No photo'); return; }
  const img = document.createElement('img');
  img.alt = name;
  img.src = value;
  slot.replaceChildren(img);
}

export class GuidedValidationError extends Error {}

export function recipientForm(request: GuidedRequest, opts: {
  edits?: Map<string,string>;
  previous?: GuidedRequest;
  check?(changes: Record<string,string>): string;
  submit?(changes: Record<string,string>): Promise<void>;
  readOnly?: boolean;
} = {}) {
  const form = document.createElement('form');
  form.className = 'guided';
  const edits = opts.edits ?? new Map<string,string>();
  const original = document.createElement('section');
  const live = document.createElement('section');
  const controls = document.createElement('fieldset');
  const status = line('p', '');
  status.setAttribute('role', 'status');
  const send = document.createElement('button');
  send.className = 'btn btn--primary';
  send.textContent = opts.previous ? tRaw('Reapply and submit') : tRaw('Submit');
  form.append(line('p', tRaw('Requested by {name}', { name: request.requester })),
    line('p', tRaw('Only these fields can change. Goes to {name} for review. Expires {date}.',
      { name: request.recipient, date: new Date(request.expiresAt).toLocaleString() })));
  original.append(line('h3', tRaw('Original')));
  if (request.artwork) {
    const slot = document.createElement('div');
    show(slot, tRaw('Original artwork'), request.artwork, true);
    original.append(slot);
  }
  live.append(line('h3', tRaw('Live preview of changes')));
  controls.disabled = !!opts.readOnly;
  const errors = new Map<string,string>();
  let busy = false;
  const update = () => {
    const changes = scopedChanges(request.fields, edits);
    const problem = Date.now() >= request.expiresAt ? tRaw('This invitation has expired.')
      : errors.values().next().value || opts.check?.(changes);
    status.textContent = problem || (!opts.submit ? tRaw('Preview only. Nothing will be sent.') : '');
    send.disabled = busy || !!opts.readOnly || !!problem || !opts.submit || !Object.keys(changes).length;
    return changes;
  };
  if (opts.previous) {
    const review = line('section', tRaw('The design changed. Review the latest values and your edits before submitting again.'));
    for (const old of opts.previous.fields) {
      const now = request.fields.find(f => f.id === old.id);
      if (!now?.editable) {
        if (old.editable) review.append(line('p', tRaw('A field is no longer editable. Its changes were discarded.')));
        continue;
      }
      if (now.type === 'image' && ((now.minWidth ?? 0) > (old.minWidth ?? 0) || (now.minHeight ?? 0) > (old.minHeight ?? 0)) && edits.delete(now.id)) {
        review.append(line('p', tRaw('The minimum size for {field} increased. Choose your photo again.', { field: now.label })));
      }
      if (old.value !== now.value) {
        review.append(line('strong', now.label));
        for (const [caption, value] of [[tRaw('Previously'), old.value], [tRaw('Now'), now.value]] as const) {
          review.append(line('small', caption));
          const slot = document.createElement('div');
          show(slot, now.label, value, now.type === 'image');
          review.append(slot);
        }
      }
    }
    form.append(review);
  }
  for (const field of request.fields) {
    const photo = field.type === 'image';
    const before = document.createElement('div');
    const after = document.createElement('div');
    show(before, field.label, field.value, photo);
    original.append(line('strong', field.label), before);
    live.append(line('strong', field.label), after);
    const label = line('label', field.label);
    const input = document.createElement('input');
    input.className = 'field-input';
    input.disabled = !field.editable;
    input.type = photo ? 'file' : 'text';
    const paint = () => {
      const value = field.editable ? edits.get(field.id) ?? field.value : field.value;
      show(after, field.label, value, photo);
      const issue = field.editable ? fieldProblem(field, value) : '';
      if (issue) errors.set(field.id, field.label + ' · ' + issue);
      else errors.delete(field.id);
      input.setAttribute('aria-invalid', String(!!issue));
      update();
    };
    if (photo) {
      input.accept = imageTypes(field).join(',');
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!field.editable || opts.readOnly || busy || !file) return;
        input.disabled = true;
        errors.set(field.id, tRaw('Checking photo…'));
        update();
        try {
          if (!imageTypes(field).includes(file.type)) throw new Error();
          const src = await readPhoto(file, field.minWidth, field.minHeight);
          if (!form.isConnected) return;
          edits.set(field.id, src);
          paint();
        } catch {
          input.value = '';
          input.setAttribute('aria-invalid', 'true');
          errors.set(field.id, tRaw('Choose a readable photo under 2 MB that meets the size requirements.'));
          update();
        } finally { input.disabled = false; }
      };
    } else {
      input.value = field.editable ? edits.get(field.id) ?? field.value : field.value;
      input.oninput = () => {
        if (!field.editable || opts.readOnly || busy) return;
        edits.set(field.id, input.value);
        paint();
      };
    }
    label.append(input);
    controls.append(label);
    if (field.editable && (photo || opts.previous)) {
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'btn';
      reset.textContent = tRaw('Keep current {field}', { field: field.label });
      reset.onclick = () => {
        if (input.disabled || busy || opts.readOnly) return;
        edits.delete(field.id);
        input.value = photo ? '' : field.value;
        paint();
      };
      controls.append(reset);
    }
    if (photo) controls.append(line('small', input.accept + ' · 2 MB · ' + (field.minWidth ?? 1) + ' × ' + (field.minHeight ?? 1) + ' px minimum'));
    paint();
  }
  form.append(original, controls, live, status, send);
  form.onsubmit = async event => {
    event.preventDefault();
    const changes = update();
    if (send.disabled || !opts.submit) return;
    busy = controls.disabled = send.disabled = true;
    try { await opts.submit(changes); }
    catch (error) {
      busy = controls.disabled = false;
      update();
      status.textContent = error instanceof GuidedValidationError ? error.message : tRaw('Could not confirm submission. Check your connection and try again.');
    }
  };
  return form;
}
