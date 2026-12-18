// SPDX-License-Identifier: MPL-2.0
import { executeFileOperationV1, type FileOperationRequestV1 } from '@lolly-tools/core/file-operation-v1';
import { imageDimensions, extractFileMetadata, sfntKind, sniffContainer } from '@lolly/engine';
import { safeFileName, type FileFactsV1 } from '@lolly-tools/core/file-v1';
import { DEFAULT_IMAGE_OPTIONS, conversionFindings, sha256Bytes, validateImageOptions, validateConvertFiles } from './file-conversion.ts';
import { carriesDetails, convertFindings } from './convert-options.ts';
import type { FileOperationFindingV1 } from '@lolly-tools/core/file-v1';
import { isJxl } from '../../../../engine/src/jxl.ts';
import { convert, detectKind, sniffOfficeZip, targetsForSource, type Target } from './convert-codecs.ts';

/** The tracks a container copy would lose, in words: `the AAC sound track (WebM cannot carry it)`. */
export function droppedTrackList(tracks: ReadonlyArray<{ kind: string; codec: string | null; action: string; reason?: string }>, container: string): string {
  const parts = tracks.filter((t) => t.action === 'drop').map((t) => {
    const what = t.kind === 'video' ? 'picture' : t.kind === 'audio' ? 'sound' : 'subtitle or data';
    const why = t.reason === 'codec-not-in-container' ? `${container} cannot carry it` : 'it cannot be copied without re-encoding';
    return `the ${t.codec ? `${t.codec.toUpperCase()} ` : ''}${what} track (${why})`;
  });
  return parts.length ? parts.join(' and ') : 'a track';
}

export async function describeFile(file: File, signal?: AbortSignal): Promise<FileFactsV1> {
  validateConvertFiles([file]);
  signal?.throwIfAborted();
  const bytes = new Uint8Array(await file.arrayBuffer()); signal?.throwIfAborted();
  const jxl = isJxl(bytes) ? (await (await import('../bridge/jxl.ts')).runJxl({ operation: 'probe', bytes }, signal)).info : undefined;
  const dimensions = jxl ? { w: jxl.width, h: jxl.height } : imageDimensions(bytes, file.type);
  const rawFormat = jxl ? 'jxl' : sfntKind(bytes) ?? extractFileMetadata(bytes).format.toLowerCase();
  // The metadata reader also reports these tag carriers, for their rights statements. A file of
  // one of them keeps the format its name declares here, as before the reader knew them.
  const detected = ['unknown', 'binary', '', 'mp3', 'flac', 'ogg', 'ogg vorbis', 'matroska', 'webm', 'docx', 'pptx'].includes(rawFormat) ? undefined : rawFormat;
  return { name: file.name, format: detected || file.name.split('.').pop()?.toLowerCase() || 'unknown', formatSource: detected ? 'detected' : 'declared', mime: file.type || 'application/octet-stream', size: file.size, sha256: await sha256Bytes(bytes), ...(dimensions ? { width: dimensions.w, height: dimensions.h } : {}) };
}
export async function runWebFileOperation(file: File, request: FileOperationRequestV1, signal?: AbortSignal, filename?: string) {
  // The report's findings are read when the operation ends, so a line written while
  // converting (which photo details carried) joins the same list.
  let findings: FileOperationFindingV1[] = [];
  return executeFileOperationV1(file, request, {
    describe: describeFile,
    effects(input) {
      if (request.operation === 'media.transmux') return { metadata: 'changed', findings: [{ code: 'container-rewritten', severity: 'warning', message: 'Media packets are copied without re-encoding. Container metadata may change; source content credentials are not carried. Copies that would drop tracks are refused.' }] };
      if (['jxl-recompress', 'jpeg-original'].includes(request.target)) return { metadata: 'preserved', findings: conversionFindings('raster', request.target) };
      const kind = ['jxl', 'png', 'jpeg', 'jpg', 'webp', 'gif', 'avif', 'bmp', 'tiff', 'heic'].includes(input.format) ? 'raster' : input.format;
      const raster = kind === 'raster' || ['svg', 'svgz'].includes(kind) && !['svg', 'svgz', 'svg-fit'].includes(request.target);
      findings = convertFindings(input.format === 'jxl' ? 'jxl' : kind, request.target, request.options);
      const carried = input.format !== 'jxl' && carriesDetails(kind, request.target, request.options);
      return { metadata: request.target === 'pdf-clean' || carried ? 'changed' : ['pdf-split', 'pdf-pages-png'].includes(request.target) ? 'removed' : raster ? 'removed' : ['svg', 'svgz'].includes(kind) ? 'preserved' : 'not-checked', findings };
    },
    async execute(source, operation) {
      if (operation.operation === 'media.transmux') {
        if (!['mp4', 'mov', 'mkv', 'webm'].includes(operation.target)) throw new Error('Unsupported media container.');
        const { transmuxContainer } = await import('./transmux.ts');
        const { BlobSource } = await import('mediabunny');
        const result = await transmuxContainer(new BlobSource(source), operation.target as 'mp4' | 'mov' | 'mkv' | 'webm', { signal });
        if (!result) throw new Error('That container cannot carry this media.');
        if (result.droppedTracks) throw new Error(`That copy would drop ${droppedTrackList(result.tracks, operation.target === 'webm' ? 'WebM' : operation.target.toUpperCase())}. Choose a compatible container; the original is unchanged.`);
        return new File([result.blob], safeFileName(`${source.name.replace(/\.[^.]+$/, '')}.${result.ext}`), { type: result.mime });
      }
      if (operation.operation !== 'convert') throw new Error('This adapter supports the convert operation.');
      const options = { ...DEFAULT_IMAGE_OPTIONS, ...operation.options }; validateImageOptions(options);
      const bytes = new Uint8Array(await source.arrayBuffer());
      let kind = detectKind(bytes, source);
      if (kind === 'unknown' && sniffContainer(bytes) === 'zip') kind = await sniffOfficeZip(bytes);
      const target = (await targetsForSource(kind, bytes, signal)).find(t => t.id === operation.target) as Target | undefined;
      if (!target) throw new Error(`Conversion to ${operation.target} is not supported for this file.`);
      const blob = await convert(bytes, kind, target, source, options, signal, (message) => findings.push({ code: 'conversion-note', severity: 'info', message: message.slice(0, 4096) }));
      const ext = blob.type === 'application/zip' ? 'zip' : target.ext;
      const name = filename && ext === target.ext ? filename : `${(filename ?? source.name).replace(/\.[^.]+$/, '')}.${ext}`;
      return new File([blob], safeFileName(name), { type: blob.type });
    },
  }, { signal });
}
