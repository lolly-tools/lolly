// SPDX-License-Identifier: MPL-2.0
/**
 * Read a partner kit from a local folder containing a compact `kit.json` (or a
 * direct path to `kit.json`) without requiring a published brand page (plan 391 M8, D8).
 */
import { lstat, readFile, realpath } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import type { BrandPageLogoV1 } from '@lolly-tools/core/brand-page-v1';
import {
  PARTNER_KIT_LOGO_SURFACES,
  PARTNER_KIT_MAX_BYTES,
  PARTNER_KIT_SCHEMA_VERSION,
  type PartnerKitV1,
} from '@lolly-tools/core/partner-kit-v1';
import type { BrandPageKitMark } from '@lolly-tools/node-shell/brand-page-read';
import { checkPartnerKit } from '@lolly/engine';
import { brandPageSvgProblem } from '../../../engine/src/brand-page.ts';
import { usageError } from './exit-codes.ts';

const MAX_MARK_BYTES = 32 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(['svg', 'png', 'jpg', 'jpeg', 'webp', 'avif']);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function safeRelativePath(path: unknown): path is string {
  return typeof path === 'string' && path.length > 0 && path.length <= 600
    && !path.startsWith('/') && !path.includes('\\') && !path.includes('\0')
    && path.split('/').every(part => part !== '' && part !== '.' && part !== '..');
}

export async function readFolderKit(
  source: string,
  rootName: string,
): Promise<{ kit: PartnerKitV1; marks: BrandPageKitMark[] }> {
  if (!/^[a-z0-9]+$/.test(rootName)) {
    throw usageError('The asset root name must contain lowercase letters and digits.', 'KIT_INVALID');
  }
  const absSource = resolve(source);
  const info = await lstat(absSource).catch(() => null);
  if (!info) throw usageError(`${source} does not exist.`, 'KIT_NOT_FOUND');

  const folder = info.isFile() ? dirname(absSource) : absSource;
  const manifestPath = info.isFile() ? absSource : join(absSource, 'kit.json');
  const manifestInfo = await lstat(manifestPath).catch(() => null);
  if (!manifestInfo?.isFile()) throw usageError(`${manifestPath} is not a file.`, 'KIT_INVALID');
  if (manifestInfo.size > PARTNER_KIT_MAX_BYTES) {
    throw usageError(`kit.json exceeds the ${PARTNER_KIT_MAX_BYTES}-byte limit.`, 'KIT_INVALID');
  }
  const [realFolder, realManifest] = await Promise.all([realpath(folder), realpath(manifestPath)]);
  if (realManifest !== join(realFolder, basename(manifestPath)) && !realManifest.startsWith(realFolder + sep)) {
    throw usageError('kit.json leads outside its folder.', 'KIT_INVALID');
  }

  let raw: unknown;
  try { raw = JSON.parse(await readFile(realManifest, 'utf8')); }
  catch { throw usageError('kit.json is not valid JSON.', 'KIT_INVALID'); }
  if (!isRecord(raw)) throw usageError('kit.json must contain a JSON object.', 'KIT_INVALID');
  if (typeof raw.id !== 'string' || !raw.id.trim()) throw usageError('kit.json needs a nonblank id.', 'KIT_INVALID');
  if (typeof raw.label !== 'string' || !raw.label.trim()) throw usageError('kit.json needs a nonblank label.', 'KIT_INVALID');

  const rawMarks = isRecord(raw.marks) ? raw.marks : isRecord(raw.logos) ? raw.logos : null;
  if (!rawMarks) {
    throw usageError('kit.json needs a marks (or logos) object mapping surfaces to mark files.', 'KIT_INVALID');
  }

  const logos: PartnerKitV1['logos'] = {};
  const marks: BrandPageKitMark[] = [];
  const kitId = raw.id.trim();

  for (const surface of PARTNER_KIT_LOGO_SURFACES) {
    const entry = rawMarks[surface];
    if (entry === undefined) continue;
    const relPath = typeof entry === 'string'
      ? entry.trim()
      : isRecord(entry) && typeof entry.path === 'string'
        ? entry.path.trim()
        : '';
    if (!safeRelativePath(relPath)) {
      throw usageError(`marks.${surface} must be a safe relative path inside the folder.`, 'KIT_INVALID');
    }
    const format = extname(relPath).slice(1).toLowerCase();
    if (!ALLOWED_FORMATS.has(format)) {
      throw usageError(`marks.${surface}: unsupported mark format "${format}".`, 'KIT_INVALID');
    }
    const target = join(folder, ...relPath.split('/'));
    const fileInfo = await lstat(target).catch(() => null);
    if (!fileInfo?.isFile()) throw usageError(`${relPath} is not a file in ${folder}.`, 'KIT_INVALID');
    if (fileInfo.size > MAX_MARK_BYTES) {
      throw usageError(`${relPath} exceeds the ${MAX_MARK_BYTES}-byte limit.`, 'KIT_INVALID');
    }
    const realFile = await realpath(target);
    if (!realFile.startsWith(realFolder + sep)) {
      throw usageError(`${relPath} leads outside the folder.`, 'KIT_INVALID');
    }
    const bytes = new Uint8Array(await readFile(realFile));
    if (format === 'svg') {
      const problem = brandPageSvgProblem(new TextDecoder().decode(bytes));
      if (problem) throw usageError(`${relPath}: ${problem}`, 'KIT_INVALID');
    }
    const logoName = isRecord(entry) && typeof entry.name === 'string' && entry.name.trim()
      ? entry.name.trim()
      : `${raw.label.trim()} (${surface})`;
    const logoRecord: BrandPageLogoV1 = {
      id: `${kitId}-${surface}`,
      name: logoName,
      path: relPath,
      surface: surface === 'light' || surface === 'dark' ? surface : 'any',
      mono: surface === 'mono',
    };
    logos[surface] = { id: `${rootName}/${kitId}/${surface}`, version: 1 };
    marks.push({ surface, logo: logoRecord, bytes, source: target });
  }
  if (!marks.length) {
    throw usageError('kit.json must declare at least one mark (light, dark, mark or mono).', 'KIT_INVALID');
  }

  const kitCandidate: Record<string, unknown> = {
    schemaVersion: PARTNER_KIT_SCHEMA_VERSION,
    id: kitId,
    label: raw.label.trim(),
    ...(typeof raw.short === 'string' && raw.short.trim() ? { short: raw.short.trim() } : {}),
    ...(isRecord(raw.usage) ? { usage: raw.usage } : {}),
    logos,
    colours: Array.isArray(raw.colours) ? raw.colours : [],
    ...(isRecord(raw.rules) ? { rules: raw.rules } : {}),
    source: { kind: 'logos', reference: folder.slice(0, 200) },
  };
  const checked = checkPartnerKit(JSON.stringify(kitCandidate));
  if (!checked.ok) throw usageError(checked.issues[0]!.message, 'KIT_INVALID');
  return { kit: checked.kit, marks };
}
