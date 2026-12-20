// SPDX-License-Identifier: MPL-2.0
type Field = { id: string; label: string; value: string; editable: boolean };
export interface RequestTask {
  kind: 'partner' | 'service';
  organisation: string;
  title: string;
  purpose: string;
  recipient: string;
  action: 'review' | 'submit' | 'download';
  artwork?: string;
  fields: Field[];
  // A non-secret, server-issued account or guest identity, never a bearer token.
  subject: string;
  workspace: string;
  object: string;
  revision: number;
}

export const label = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
const artwork = (x: unknown): x is string => typeof x === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(x);

/** Project the server response onto the fields the visitor may see. */
export function readRequest(value: unknown): RequestTask | null {
  if (!value || typeof value !== 'object') return null;
  const { kind, organisation, title, purpose, recipient, action, artwork: image, fields,
    subject, workspace, object, revision } = value as RequestTask;
  if (kind === 'partner' ? action !== 'review' || !artwork(image)
    : kind !== 'service' || (action !== 'download' && action !== 'submit')) return null;
  if (![organisation, title, purpose, recipient, subject, workspace, object].every(label)
    || !Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(fields)) return null;
  const ids = new Set<string>();
  const visible: Field[] = [];
  for (const field of fields) {
    if (!field || !label(field.id) || ids.has(field.id) || !label(field.label)
      || typeof field.value !== 'string' || typeof field.editable !== 'boolean') return null;
    const { id, label: name, value: text, editable } = field;
    ids.add(id);
    visible.push({ id, label: name, value: text, editable });
  }
  if (kind === 'partner' && !visible.some(f => f.editable)) return null;
  return { kind, organisation, title, purpose, recipient, action, fields: visible, subject, workspace, object, revision,
    ...(artwork(image) ? { artwork: image } : {}) };
}

