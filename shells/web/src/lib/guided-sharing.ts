// SPDX-License-Identifier: MPL-2.0
import { estimateWrappedTextHeight } from '../../../../engine/src/what-stays.ts';
import { tRaw } from '../i18n.ts';

export interface GuidedField {
  id: string;
  label: string;
  value: string;
  editable: boolean;
  type: 'text' | 'image';
  required?: boolean;
  maxLength?: number;
  width?: number;
  height?: number;
  fontSize?: number;
  minWidth?: number;
  minHeight?: number;
  formats?: string[];
}

export interface GuidedRequest {
  requester: string;
  recipient: string;
  expiresAt: number;
  fields: GuidedField[];
  artwork?: string;
}

export const raster = (s: unknown): s is string => typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(s);

export function readGuidedFields(raw: GuidedField[]): GuidedField[] | null {
  const fields: GuidedField[] = [];
  const ids = new Set<string>();
  for (const f of raw) {
    if (!f || !/^[a-zA-Z][\w-]{0,79}$/.test(f.id) || ids.has(f.id) || !f.label?.trim()
      || typeof f.value !== 'string' || typeof f.editable !== 'boolean'
      || (f.type !== 'text' && f.type !== 'image') || (f.type === 'image' && f.value && !raster(f.value))) return null;
    const { id, label, value, editable, type, required, maxLength, width, height, fontSize, minWidth, minHeight, formats } = f;
    if ([maxLength, width, height, fontSize, minWidth, minHeight].some(v => v !== undefined && (!Number.isFinite(v) || v <= 0))
      || (formats && (!Array.isArray(formats) || !formats.length || formats.some(x => !['jpeg','png','webp'].includes(x))))) return null;
    ids.add(id);
    fields.push({ id, label, value, editable, type, required, maxLength, width, height, fontSize, minWidth, minHeight, formats });
  }
  return fields.length && fields.length <= 24 ? fields : null;
}

export function fieldProblem(f: GuidedField, value: string): string {
  if (f.required && !value.trim()) return tRaw('Enter a value for this field.');
  if (f.type === 'image') {
    if (value && (!raster(value) || value.length > 2796230 || !imageTypes(f).includes(value.slice(5, value.indexOf(';'))))) {
      return tRaw('Choose an allowed still image under 2 MB.');
    }
  } else if ((f.maxLength && value.length > f.maxLength) ||
    (f.width && f.height && f.fontSize && estimateWrappedTextHeight(value, f.width, f.fontSize) > f.height)) {
    return tRaw('Shorten this text to fit the design.');
  }
  return '';
}

export function imageTypes(f: GuidedField): string[] {
  return (f.formats ?? ['png','jpeg','webp']).map(type => 'image/' + type);
}

/** Only carry edits across a revision within the same authenticated request. */
export function scopedChanges(fields: GuidedField[], edits: ReadonlyMap<string, string>) {
  return Object.fromEntries(fields.filter(f => f.editable && edits.has(f.id) && edits.get(f.id) !== f.value)
    .map(f => [f.id, edits.get(f.id)!]));
}
