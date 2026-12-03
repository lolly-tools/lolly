// SPDX-License-Identifier: MPL-2.0
import { extractSite } from '../../shells/web/src/lib/design-system/extract-site.ts';
import { rondoFromFile, rondoFromShareLink, rondoSourceBytes } from '../../engine/src/rondo-source.ts';
import { parseStaged } from '../../packages/rondo/src/staged.ts';
import { readBrandStyleEvidence, summarizeBrandStyles } from '../../engine/src/brand-evidence.ts';
import { addColourRole, bindRole, colourRoleTable, colourRolesBrief, readColourRoles, removeColourRole, setRoleValue, unbindRole } from '../../engine/src/colour-roles.ts';
import { addColourway, colourwayRolesOf } from '../../engine/src/colourway.ts';
import { contextTokens } from '../../engine/src/brand-context.ts';
import { createTokenSet } from '../../engine/src/tokens.ts';
/**
 * Fuzz targets: the engine's untrusted-input parsers, each with a small seed
 * corpus of VALID inputs (built from the engine's own writers / real container
 * layouts) and an async invoke() that feeds one mutated buffer through the
 * parser. invoke() MUST NOT swallow errors - the runner's try/catch classifies
 * them (a thrown validation Error is the desired behaviour; a hang or an
 * allocation blow-up is a finding).
 *
 * Entry points (verified against the modules + existing tests):
 *   - c2pa-verify   : verifyC2pa(bytes) - top-level verifier
 *   - cbor          : decodeCbor(bytes) - the claim decoder, hit directly
 *   - media-sniff   : sniffAnimatedRaster + sniffVideoContainer
 *   - output-facts  : inspectOutput(bytes) - the export report's readers over finished files
 *   - pdf-map       : interpretPdfPage(page) + parseToUnicode(str)
 *   - pdf-derived   : SVG/text/artwork/redaction consumers over hostile PdfNode structure
 *   - x509          : parseCertificate(der) - the DER/X.509 cert parser
 *   - file-metadata : extractFileMetadata(bytes) - the /verify metadata reveal
 *   - strip-metadata: stripMetadata(bytes, fmt) - the clean-copy byte surgery
 *   - video-meta    : embedMp4Meta / embedWebmMeta - container walkers (shared with the c2pa read side)
 *   - data-import   : parseDataRows(text) - CSV/JSON → blocks rows
 *   - brand-import  : token JSON/set files/Penpot token + page-part walkers
 *   - tar-read      : readTar/readTarGz over USTAR and gzip framing
 *   - raster-decode : BMP, ICO/CUR, APNG and animated-WebP container readers
 *   - epub-read     : bounded ZIP + OCF/OPF/XHTML prose extraction
 *   - jpeg-structure: shared marker walker/splicer plus MPF gain-map offset repair
 *   - svg-readers   : colour/layer/custom-geometry/path readers over one hostile SVG string
 *   - keyframes     : parse/normalise/evaluate the URL-mode `kf` wire grammar
 *   - midi          : Standard MIDI event walker plus note-to-pattern mapping
 *   - smf           : lossless Standard MIDI File reader, then the writer must give the same bytes back
 *   - zzfxm         : guarded procedural-song object validation and PCM rendering
 *   - rondo-source  : rondocode song files and share links (base64url + dictionary DEFLATE)
 *   - rondo-staged  : the validator between the rondocode vm and the DSP (packages/rondo)
 *   - radiance      : RGBE header/scanline reader over writer-produced HDR files
 *   - seal          : edge record/range parser and bounded message assembly
 *   - png-unfilter  : PNG/PDF predictor reversal with byte-derived dimensions
 *   - watermark-analysis: fixed-shape LSB, TrustMark and Content Seal analysis
 *   - pptx-read     : readPptx(parts, parseXml) + isPptx - the .pptx part-map reader
 *   - pptx-patch    : rebrandPptxParts(parts, plan) - the surgical .pptx rebrand
 *   - icc           : parseIccProfile(bytes) + evaluate - the ICC profile reader
 *   - pptx-bridge   : createPptxAPI().inspect(bytes) - the web bridge's capped unzip + inspect end-to-end
 *   - der-read      : derTlv/derChildren walk + ecdsaDerToRaw - the shared DER/ASN.1 TLV walker
 *   - c2pa-extract  : parseC2paStore / collectActionChain / prepareC2paIngredientFromStore / sniffFormat
 *   - c2pa-containers: attachC2paStore(bytes, fmt, store) + embedC2paInPdf - the placement-side container walkers
 *   - url-pack      : unpackToken(token) + expandQuery(query) - the `z` param decoder (DEFLATE bomb caps)
 *   - wav           : parseWav(bytes) - the RIFF/WAVE container walker
 *   - video-probe   : probeVideoContainer(bytes) - the MOV/MP4/MXF header probe (no decode)
 *   - depth-hint    : depthHint(bytes) - the ingest bit-depth header sniff (web shell lib)
 *   - lut-parse     : parseCubeLut / parse3dlLut - the .cube/.3dl colour-grade LUT readers
 *   - docx-read     : readDocx(parts, parseXml) + isDocx, then both doc-md serialisers
 *   - svg-items     : svgItemsOf(svg, parseXml) then vectorItemsToRows and vectorItemsSvg - a drawing read as bounded items (plan 275 decision 32)
 *   - layout-abi    : raw WASM layout_alloc/layout_solve bytes through Rust serde_json and modern flex/grid routines
 *   - penpot-layout : importPenpotLayouts + penpotChildrenPaintOrder, then Design request placement/evaluation
 *   - design-guides : v1/v2 guide text/JSON, canonical reparse and finite snap targets without DOM
 *   - dxf           : the DXF reader (WASM tag reader, entity list), then the flattener and Design boxes over what it returns
 *   - font-inspect  : inspectFont + glyphsForText over a real variable TTF, its WOFF wrapper and crafted overlapping cmap 4/12 tables (sfnt directory, name, fvar, cmap 4/12)
 *   - woff2-preflight: preflightWoff2 over a real WOFF2 webfont and a crafted collection header (the bounds checked before the WOFF2 decoder runs)
 *   - woff2-decode  : the WOFF2 decoder module (wuff with brotli-decompressor) over whole mutated files, without the preflight
 *   - woff2-rebuild : the same module over mutated decompressed tables, compressed again, so the glyf, loca and hmtx rebuilding is reached
 */

import { storeZip } from '../../engine/src/zip.ts';
import { inspectFont, glyphsForText } from '../../engine/src/font-inspect.ts';
import { sfntToWoff } from '../../engine/src/font-convert.ts';
import { readFileSync, readdirSync } from 'node:fs';
import { readEmojiPack } from '../../engine/src/emoji-pack.ts';
import { prepareEmojiSvg, emojiSvgMarkup } from '../../engine/src/emoji-svg.ts';
import { emojiGraphemes, segmentEmojiText } from '../../engine/src/emoji-segment.ts';
import { sha256Hex } from '../../engine/src/bytes.ts';
import emojiSeed from '../fixtures/emoji/twemoji/manifest.json' with { type: 'json' };
import { inspectPreparation, applyPreparation } from '../../engine/src/prepare.ts';
import { embedC2paInPdf, embedC2pa, attachC2paStore, encodeCbor, type Signer } from '../../engine/src/c2pa.ts';
import { generateSigner, generateCaRoot, issueLeafCert } from '../../engine/src/x509.ts';
import { verifyC2pa, parseCertificate, decodeCbor } from '../../engine/src/c2pa-verify.ts';
import { derTlv, derChildren, ecdsaDerToRaw, ecdsaRawToDer, type DerTlv } from '../../engine/src/der-read.ts';
import {
  parseC2paStore, collectActionChain, prepareC2paIngredientFromStore,
  extractC2paStore, sniffFormat, type SniffFormat,
} from '../../engine/src/c2pa-extract.ts';
import { unpackToken, expandQuery, hasPackedState, packQuery } from '../../engine/src/url-pack.ts';
import { parseWav } from '../../engine/src/wav.ts';
import { bytesProbeSource, probeVideoContainer, VideoProbeError } from '../../engine/src/video-container-probe.ts';
import { parseCubeLut, parse3dlLut } from '../../engine/src/grade.ts';
import { readPsd } from '../../engine/src/psd.ts';
import { writePsd } from '../../engine/src/psd-write.ts';
import { readXcf } from '../../engine/src/xcf.ts';
import type { InflateFn } from '../../engine/src/raster-layers.ts';
import { buildXcf } from '../helpers/xcf-fixture.ts';
import { overlappingCmap4Font, cmap12Font } from '../helpers/font-cmap-fixture.ts';
import { brotliCompressSync, brotliDecompressSync, constants as zlibConstants, deflateRawSync, deflateSync, inflateSync } from 'node:zlib';
import { sniffAnimatedRaster, sniffVideoContainer } from '../../engine/src/media-sniff.ts';
import { inspectOutput } from '../../engine/src/output-facts.ts';
import { computePrintGeometry } from '../../engine/src/print-marks.ts';
import * as outputFixtures from '../helpers/output-fixtures.ts';
import { interpretPdfPage, parseToUnicode, type PdfNode } from '../../engine/src/pdf-map.ts';
import { pdfNodesToSvg, cullPdfNodes, pdfNodeExtent } from '../../engine/src/pdf-svg.ts';
import { extractPageText, joinPageText } from '../../engine/src/pdf-text.ts';
import { findVectorArtwork } from '../../engine/src/pdf-artwork.ts';
import { readColorTable } from '../../engine/src/color-table.ts';
import { findHiddenText, findHiddenTextInPages, describeHiddenText } from '../../engine/src/pdf-redaction.ts';
import { extractFileMetadata } from '../../engine/src/file-metadata.ts';
import { stripMetadata, type StripFormat } from '../../engine/src/strip-metadata.ts';
import { AUDIO_STRIP_FORMATS, inspectAudioMetadata, stripAudioMetadata } from '../../engine/src/strip-audio.ts';
import { buildFlac, buildFragmentedMp4, buildMp3, buildMp4, buildOpus, buildWav, XING_FRAMES } from '../helpers/audio-fixtures.ts';
import { embedMp4Meta, embedWebmMeta, videoProvenanceTags } from '../../engine/src/video-meta.ts';
import { parseDataRows } from '../../engine/src/data-import.ts';
import {
  assembleTokenSetFiles, coerceTokensDoc, extractPenpotProject,
  scanPenpotAppliedTokens, scanPenpotUsage,
} from '../../engine/src/brand-import.ts';
import { packTiff } from '../../engine/src/tiff.ts';
import { packTar } from '../../engine/src/tar.ts';
import { readTar, readTarGz } from '../../engine/src/tar-read.ts';
import { gzip } from '../../engine/src/gzip.ts';
import { encodeBmp, decodeBmp } from '../../engine/src/bmp.ts';
import { decodeIco } from '../../engine/src/ico-decode.ts';
import { packPng } from '../../engine/src/png.ts';
import { packApng } from '../../engine/src/apng.ts';
import { demuxApng } from '../../engine/src/apng-decode.ts';
import { packWebpAnim } from '../../engine/src/webp-anim.ts';
import { demuxWebpAnim } from '../../engine/src/webp-anim-decode.ts';
import { writeEpub } from '../../engine/src/epub.ts';
import { readEpub } from '../../engine/src/epub-read.ts';
import {
  buildJpegSegment, findJpegSegment, findJpegSegments, insertJpegSegments,
  jpegSegmentBody, scanJpegSegments, JPEG_APP_IDS,
} from '../../engine/src/jpeg-segments.ts';
import { assembleGainMapJpeg, repairMpfOffsets } from '../../engine/src/gainmap-jpeg.ts';
import type { GainMapMeta } from '../../engine/src/gainmap.ts';
import { parseIccProfile, iccGamutSource } from '../../engine/src/icc.ts';
import { isPptx, readPptx, type PptxParts } from '../../engine/src/pptx-read.ts';
import { isDocx, readDocx, type DocxParts } from '../../engine/src/docx-read.ts';
import { mdFromBlocks, htmlFromBlocks } from '../../engine/src/doc-md.ts';
import { rebrandPptxParts, type PartMap, type RebrandPlan } from '../../engine/src/pptx-patch.ts';
import { createPptxAPI, looksLikePptxFile } from '../../shells/web/src/bridge/pptx.ts';
import { depthHint } from '../../shells/web/src/lib/image-sample.ts';
import { inspectedGlb } from '../../shells/web/src/lib/gltf-container.ts';
import { glbOf, jsonBytes, triangleGlb, triangleGltf, triangleManifest } from '../helpers/studio3d-gltf.ts';
import { extractSvgColors } from '../../engine/src/svg-colors.ts';
import { enumerateSvgLayers, svgRootViewBox } from '../../engine/src/svg-layers.ts';
import { svgToCustGeomPaths, svgToNativePptx } from '../../engine/src/svg-custgeom.ts';
import { makeGeomApi } from '../../engine/src/geom-api.ts';
import { parseSvgPath, parseSvgPathArgs } from '../../engine/src/svg-path.ts';
import { evaluateKf, kfChannelsUsed, parseKf, serialiseKf } from '../../engine/src/keyframes.ts';
import {
  parsePresentInteractDepth, parsePresentInteractOpts, serialisePresentInteractOpts,
  resolvePresentInteractDepth, resolvePresentInteractStops, samplePresentInteractAuto,
} from '../../engine/src/present-interact.ts';
import { compileMotionCues } from '../../engine/src/motion-cues.ts';
import { parseSampleTimes, sequenceSampleTimes } from '../../engine/src/sequence-samples.ts';
import { parseMotionParams } from '../../engine/src/motion-sampling.ts';
import { validRequest, validateNegotiation, validateHttpHeaders, allowedOrigin } from '../../services/mcp/src/negotiation.ts';
import { midiToSong, parseMidi } from '../../engine/src/midi.ts';
import { readSmf, writeSmf, SmfError } from '../../engine/src/smf.ts';
import { renderZzfxm, type ZzfxSong } from '../../engine/src/zzfxm.ts';
import { packRadiance, parseRadianceHeader, readRadiance } from '../../engine/src/radiance.ts';
import { assembleSealMessage, parseSealRecords } from '../../engine/src/seal.ts';
import { unfilterPng } from '../../engine/src/png-unfilter.ts';
import { analyzeLsb } from '../../engine/src/steganalysis.ts';
import { decodeTrustmarkPayload } from '../../engine/src/trustmark.ts';
import { contentSealConsensus, CONTENTSEAL_MESSAGE_BITS } from '../../engine/src/contentseal.ts';
import { zipSync } from 'fflate';
import { JSDOM } from 'jsdom'; // typed by tests/jsdom.d.ts (no @types/jsdom exists)
import { invokeLayoutAbi, layoutAbiSeeds, invokePenpotLayoutEvaluation, penpotLayoutSeeds } from './layout-targets.ts';
import { invokeLollyRenderEnvelope, invokeLollyRenderPicture, lollyRenderEnvelopeSeeds, lollyRenderPictureSeeds, lollyRenderUnavailable } from './lolly-render-targets.ts';
import { designGuideSeeds, invokeDesignGuides } from './design-guides-target.ts';
import { designHierarchySeeds, invokeDesignHierarchy } from './design-hierarchy-target.ts';
import { lollyHierarchySeeds, invokeLollyHierarchy } from './lolly-hierarchy-target.ts';

export interface FuzzTarget {
  name: string;
  /** Build the valid seed corpus (async - some seeds come from the signer). */
  seeds(): Promise<Uint8Array[]>;
  /** Feed one buffer through the parser. Throwing is fine; hanging/alloc is not. */
  invoke(bytes: Uint8Array): Promise<void>;
  /**
   * Why the parser cannot run on this machine (a native module that is not built), or
   * null. A target that says so is skipped by name rather than passed without running.
   */
  unavailable?(): string | null;
}

const bytesOf = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const u32be = (n: number): Uint8Array => Uint8Array.of((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
const u32le = (n: number): Uint8Array => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff);

// ── minimal real containers (mirroring tests/c2pa-formats.test.ts) ────────────

const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array): number => { let c = 0xffffffff; for (const x of b) c = CRC_T[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const pngChunk = (type: string, data: Uint8Array): Uint8Array => {
  const td = concat([bytesOf(type), data]);
  return concat([u32be(data.length), td, u32be(crc32(td))]);
};
function tinyPng(): Uint8Array {
  const ihdr = Uint8Array.of(0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0);
  const idat = Uint8Array.of(0x78, 0x01, 0x01, 0x02, 0x00, 0xfd, 0xff, 0x00, 0x7b, 0x00, 0x7c, 0x00, 0xf8);
  return concat([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', new Uint8Array(0))]);
}
function tinyJpeg(): Uint8Array {
  const app0 = concat([Uint8Array.of(0xff, 0xe0, 0x00, 0x10), bytesOf('JFIF\0'), Uint8Array.of(1, 1, 0, 0, 1, 0, 1, 0, 0)]);
  return concat([Uint8Array.of(0xff, 0xd8), app0, Uint8Array.of(0xff, 0xd9)]);
}
function tinyGif(frames = 1): Uint8Array {
  const out: number[] = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0x00, 0, 0];
  for (let i = 0; i < frames; i++) out.push(0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0x00, 0x02, 0x01, 0x00, 0x00);
  out.push(0x3b);
  return Uint8Array.from(out);
}
const tinySvg = (): Uint8Array => bytesOf('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#30ba78"/></svg>');
function tinyWebp(): Uint8Array {
  const vp8 = concat([bytesOf('VP8 '), u32le(2), Uint8Array.of(0, 0)]);
  const body = concat([bytesOf('WEBP'), vp8]);
  return concat([bytesOf('RIFF'), u32le(body.length), body]);
}
function animWebp(): Uint8Array {
  const vp8x = concat([bytesOf('VP8X'), u32le(10), Uint8Array.of(0x02, 0, 0, 0, 0, 0, 0, 0, 0, 0)]);
  const body = concat([bytesOf('WEBP'), vp8x]);
  return concat([bytesOf('RIFF'), u32le(body.length), body]);
}
const mp4box = (type: string, ...parts: Uint8Array[]): Uint8Array => { const p = concat(parts); return concat([u32be(8 + p.length), bytesOf(type), p]); };
const tinyMp4 = (): Uint8Array => concat([
  mp4box('ftyp', bytesOf('isom'), u32be(0), bytesOf('isom'), bytesOf('mp42')),
  mp4box('moov', mp4box('mvhd', new Uint8Array(100))),
  mp4box('mdat', new Uint8Array(16)),
]);
const ebVint = (n: number): Uint8Array => { const out = new Uint8Array(4); out[0] = 0x10 | ((n >>> 24) & 0x0f); out[1] = (n >>> 16) & 0xff; out[2] = (n >>> 8) & 0xff; out[3] = n & 0xff; return out; };
const eb = (id: number[], payload: Uint8Array): Uint8Array => concat([Uint8Array.from(id), ebVint(payload.length), payload]);
// Every declared size is the REAL length of what follows. That matters: an EBML
// header whose size byte undercounts its own content puts the Segment somewhere
// other than where segOff computes, and both walkers (placeWebm,
// embedWebmMeta) then bail at the front door on every iteration - the seed would
// look fine to a sniffer and still test nothing.
function tinyWebm(): Uint8Array {
  const head = eb([0x42, 0x86], Uint8Array.of(1));                      // DocTypeVersion
  const tracks = eb([0x16, 0x54, 0xae, 0x6b], new Uint8Array(2));       // Tracks
  return concat([
    Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3), ebVint(head.length), head,   // EBML header
    Uint8Array.of(0x18, 0x53, 0x80, 0x67), ebVint(tracks.length), tracks, // Segment
  ]);
}

// Tagless MP3 (frame sync + junk audio) - the placer prepends its ID3v2 tag,
// and a stamped one seeds the ID3 frame walk on the extract side.
const tinyMp3 = (): Uint8Array => concat([Uint8Array.of(0xff, 0xfb, 0x90, 0x00), bytesOf('fake-mp3-audio-frames')]);

function buildTestPdf(): Uint8Array {
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  const push = (s: string): void => { offsets.push(out.length); out += s; };
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  push('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n');
  const xrefOff = out.length;
  out += 'xref\n0 4\n0000000000 65535 f \n';
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xrefOff}\n%%EOF\n`;
  return bytesOf(out);
}

// ── the targets ───────────────────────────────────────────────────────────────

export const c2paVerifyTarget: FuzzTarget = {
  name: 'c2pa-verify',
  async seeds() {
    const pdf = buildTestPdf();
    const stampedPdf = await embedC2paInPdf(pdf, { title: 'Fuzz', claimGenerator: 'LollyFuzz/1.0' });
    const out: Uint8Array[] = [stampedPdf, pdf, tinyPng(), tinyJpeg(), tinyGif(2), tinySvg(), tinyWebp(), tinyMp4(), tinyWebm(), tinyMp3()];
    // Credentialed rasters/video/audio across formats exercise every extractor.
    for (const [bytes, fmt] of [[tinyPng(), 'png'], [tinyJpeg(), 'jpg'], [tinyGif(1), 'gif'], [tinySvg(), 'svg'], [tinyMp4(), 'mp4'], [tinyWebm(), 'webm'], [tinyMp3(), 'mp3']] as const) {
      try { out.push(await embedC2pa(bytes, fmt, { title: 'Fuzz', claimGenerator: 'LollyFuzz/1.0' })); } catch { /* format may be unsupported in this build */ }
    }
    return out;
  },
  async invoke(bytes) { await verifyC2pa(bytes); },
};

export const mediaSniffTarget: FuzzTarget = {
  name: 'media-sniff',
  async seeds() {
    return [tinyPng(), tinyGif(2), tinyGif(1), tinyWebp(), animWebp(), tinyMp4(), tinyWebm(), tinyJpeg()];
  },
  async invoke(bytes) {
    sniffAnimatedRaster(bytes, { mime: 'image/png', name: 'x.png' });
    sniffAnimatedRaster(bytes, { mime: 'image/webp', name: 'x.webp' });
    sniffAnimatedRaster(bytes, {});
    sniffVideoContainer(bytes);
  },
};

// ─── output-facts: the export report's readers over finished files ─────────
// Every container the report reads, including a PDF whose page tree sits in a
// compressed object stream, so mutations reach the inflate budget as well, an SVG
// print sheet, and short copies of the inputs that made the first readers quadratic.
export const outputFactsTarget: FuzzTarget = {
  name: 'output-facts',
  async seeds() {
    const f = outputFixtures;
    return [
      f.rgbaPng({ dpi: 300, text: true }), f.jpeg({ dpi: 150 }), f.gif(), f.webp(), f.mp4(16), f.webm(),
      f.encryptedPdf(), await f.pdf({ objectStreams: true, pages: 2, text: true }),
      f.bytesOf('<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm"><text>a</text></svg>'),
      f.bytesOf('%!PS-Adobe-3.0 EPSF-3.0\n%%HiResBoundingBox: 0 0 595.28 841.89\n0 0 0 1 setcmykcolor\n'),
      packTiff(new Uint8Array(12), { width: 2, height: 2, dpi: 300 }),
      f.printSheetSvg(computePrintGeometry({ trimWpt: 141.73, trimHpt: 141.73, bleedPt: 8.5, marks: { crop: true } })),
      // Short copies of the shapes that once made a reader quadratic, so mutations start near them.
      ...Object.values(f.pathologicalOutputs(4096, b => new Uint8Array(deflateSync(b)))),
    ];
  },
  async invoke(bytes) {
    inspectOutput(bytes);
  },
};

const PDF_CONTENT_SEEDS: string[] = [
  '0.2 0.7 0.5 rg 40 200 120 60 re f',
  '0 0 0 rg 10 10 m 10 60 l 110 60 l 110 10 l h f',
  '0.866 0.5 -0.5 0.866 0 0 cm 0 0 100 40 re f',
  'BT /F1 12 Tf 40 700 Td (Hello world) Tj ET',
  'q 1 0 0 1 40 200 cm 0 0 60 60 re f Q',
  '/OC /MC0 BDC 0 0 0 rg 5 5 20 20 re f EMC',
  '[(Kern) -200 (ed) 300 (text)] TJ',
  '0.1 0.2 0.3 0.4 k 0 0 10 10 re B',
];
const TOUNICODE_SEED = 'begincmap\nbeginbfchar\n<0041> <0041>\n<0042> <0042>\nendbfchar\nbeginbfrange\n<0043> <0045> <0043>\n<0046> <0048> [<0046> <0047> <0048>]\nendbfrange\nendcmap';
// A wide-code (8 hex digit) variant so byte mutations can reach the range-span
// blow-up class the parser must clamp (a hostile CMap driving a giant loop).
const TOUNICODE_WIDE_SEED = 'begincmap\nbeginbfrange\n<00000010> <00000020> <0041>\n<00010000> <00010005> [<0041> <0042> <0043> <0044> <0045> <0046>]\nendbfrange\nendcmap';

export const pdfMapTarget: FuzzTarget = {
  name: 'pdf-map',
  async seeds() {
    return [...PDF_CONTENT_SEEDS.map(bytesOf), bytesOf(TOUNICODE_SEED), bytesOf(TOUNICODE_WIDE_SEED)];
  },
  async invoke(bytes) {
    // Byte-transparent latin1 view - the shell hands the interpreter a decoded
    // content string; binary bytes survive as char codes.
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!);
    interpretPdfPage({ content: s, width: 400, height: 300 });
    parseToUnicode(s);
  },
};

export const x509Target: FuzzTarget = {
  name: 'x509',
  async seeds() {
    const out: Uint8Array[] = [];
    const signer = await generateSigner();
    out.push(signer.certDer);
    const root = await generateCaRoot();
    out.push(root.certDer);
    // A real leaf, using the signer's SPKI (pulled back out is overkill - the
    // signer cert IS a full v3 cert, enough shape for the DER walker).
    const leaf = await issueLeafCert({ caCertDer: root.certDer, caPrivateKey: root.pkcs8Der, spkiDer: signer.certDer.slice(0), email: 'a@b.co' })
      .catch(() => null);
    if (leaf) out.push(leaf);
    return out;
  },
  async invoke(bytes) {
    // The read-side X.509 certificate parser (shared DER walker); this is the
    // parser that eats every x5chain cert out of an attacker-controlled file.
    parseCertificate(bytes);
  },
};

// ── icc: the ICC profile reader ───────────────────────────────────────────────
//
// Profiles arrive inside user-supplied JPEG/PNG/PDF/TIFF, so the reader takes
// attacker bytes on the export and verify paths. Seeds are minimal but VALID
// profiles built here (a v2 lut16Type and a v4 lutAtoBType), because the stock
// ColorSync files are not present on every machine the fuzzer runs on.

/** A minimal valid profile carrying one A2B0 element. */
function iccProfileWith(element: number[], major = 2): Uint8Array {
  const head = new Array<number>(128).fill(0);
  head.splice(8, 1, major);
  for (const [at, s] of [[12, 'prtr'], [16, 'RGB '], [20, 'Lab '], [36, 'acsp']] as const) {
    head.splice(at, 4, ...bytesOf(s));
  }
  const tagOff = 128 + 4 + 12;
  const all = [...head, ...u32be(1), ...bytesOf('A2B0'), ...u32be(tagOff), ...u32be(element.length), ...element];
  all.splice(0, 4, ...u32be(all.length));
  return Uint8Array.from(all);
}

/** lut16Type, 3→3, a 2-point grid with 2-entry identity curves either side. */
function iccMft2Element(): number[] {
  const el: number[] = [...bytesOf('mft2'), 0, 0, 0, 0, 3, 3, 2, 0];
  for (const v of [1, 0, 0, 0, 1, 0, 0, 0, 1]) el.push(...u32be(v * 65536));
  el.push(0, 2, 0, 2);
  for (let d = 0; d < 3; d++) el.push(0, 0, 0xff, 0xff);
  for (let i = 0; i < 8; i++) el.push(0xff, 0x00, 0x80, 0x00, 0x80, 0x00);
  for (let k = 0; k < 3; k++) el.push(0, 0, 0xff, 0xff);
  return el;
}

/** lutAtoBType, 3→3: A curves → 16-bit CLUT → B curves. */
function iccMabElement(): number[] {
  const curv = (): number[] => [...bytesOf('curv'), 0, 0, 0, 0, ...u32be(0)];
  const a: number[] = [...curv(), ...curv(), ...curv()];
  const clut: number[] = [2, 2, 2, ...new Array<number>(13).fill(0), 2, 0, 0, 0];
  for (let i = 0; i < 8; i++) clut.push(0xff, 0xff, 0x80, 0x80, 0x80, 0x80);
  const b: number[] = [...curv(), ...curv(), ...curv()];
  const offA = 32;
  const offClut = offA + a.length;
  const offB = offClut + clut.length;
  return [
    ...bytesOf('mAB '), 0, 0, 0, 0, 3, 3, 0, 0,
    ...u32be(offB), ...u32be(0), ...u32be(0), ...u32be(offClut), ...u32be(offA),
    ...a, ...clut, ...b,
  ];
}

export const iccTarget: FuzzTarget = {
  name: 'icc',
  async seeds() {
    return [iccProfileWith(iccMft2Element()), iccProfileWith(iccMabElement(), 4)];
  },
  // Contract: parseIccProfile never throws - a malformed profile is null. So any
  // throw is a finding, as are the runner's hang and allocation classes (the LUT
  // geometry caps). Evaluation is exercised too: a profile that parses must be
  // safe to transform with, however absurd the geometry it declared.
  async invoke(bytes) {
    const p = parseIccProfile(bytes);
    if (!p) return;
    p.hasIntent('relative');
    for (const intent of ['perceptual', 'relative', 'saturation', 'absolute'] as const) {
      p.toLab(intent, new Array(Math.min(p.nChannels, 15)).fill(0.4));
      p.fromLab(intent, [50, 10, -20]);
      const g = iccGamutSource(p, intent);
      g.contains(0.5, 0.1, 120);
      g.inkCoverage?.(0.5, 0.1, 120);
    }
  },
};

export const cborTarget: FuzzTarget = {
  name: 'cbor',
  async seeds() {
    // The writer's own encodings of realistic claim shapes - every major type,
    // nesting, and both string kinds - so mutation reaches the decoder's paths.
    return [
      encodeCbor({ 'dc:title': 'Fuzz', alg: 'sha256', assertions: [{ url: 'self#jumbf=c2pa.assertions/c2pa.hash.data', hash: new Uint8Array(32) }] }),
      encodeCbor([1, -5, 42, true, null, 'text', { nested: [{ deeper: 'x' }] }]),
      encodeCbor(new Map<unknown, unknown>([['actions', [{ action: 'c2pa.created' }]], [1, 2]])),
      encodeCbor('plain string'),
      encodeCbor(1234567890123),
      // Half/single/double floats the decoder must read (0xf9/0xfa/0xfb) - the
      // writer can't emit them, so hand-author the three heads.
      Uint8Array.from([0xf9, 0x3c, 0x00]),                                     // half 1.0
      Uint8Array.from([0xfa, 0x40, 0x49, 0x0f, 0xdb]),                          // single ~π
      Uint8Array.from([0xfb, 0x3f, 0xf0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),  // double 1.0
    ];
  },
  async invoke(bytes) { decodeCbor(bytes); },
};

export const fileMetadataTarget: FuzzTarget = {
  name: 'file-metadata',
  async seeds() {
    const tiff = packTiff(new Uint8Array(3), { width: 1, height: 1, meta: { software: 'LollyFuzz', author: 'Fuzz' }, description: 'seed' });
    const pngWithText = concat([
      Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
      pngChunk('IHDR', Uint8Array.of(0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0)),
      pngChunk('tEXt', bytesOf('Software\0LollyFuzz')),
      pngChunk('iTXt', bytesOf('Comment\0\0\0en\0\0hello')),
      pngChunk('IEND', new Uint8Array(0)),
    ]);
    // The tag carriers read for rights statements (tag-readers.ts): ID3v2, Vorbis
    // comments in FLAC and Ogg, Matroska tags, MP4 user data and Office property parts.
    const office = storeZip([
      { name: 'word/document.xml', bytes: bytesOf('<x/>') },
      { name: 'docProps/core.xml', bytes: bytesOf('<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:rights>seed</dc:rights></cp:coreProperties>') },
      { name: 'docProps/custom.xml', bytes: bytesOf('<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"><property name="License"><a>seed</a></property></Properties>') },
    ]);
    const tags = videoProvenanceTags({ tool: 'Fuzz', software: 'LollyFuzz' }, new Date(0));
    return [
      tinyJpeg(), tinyPng(), pngWithText, tinyWebp(), tinySvg(), tiff, tinyGif(1),
      buildMp3(), buildFlac(), buildOpus(), buildWav(), embedWebmMeta(tinyWebm(), tags), embedMp4Meta(tinyMp4(), tags), office,
    ];
  },
  // Contract: never throws, never hangs - a malformed block yields fewer fields.
  async invoke(bytes) { extractFileMetadata(bytes); },
};

export const stripMetadataTarget: FuzzTarget = {
  name: 'strip-metadata',
  async seeds() {
    return [tinyJpeg(), tinyPng(), tinySvg()];
  },
  async invoke(bytes) {
    for (const fmt of ['jpeg', 'png', 'svg'] as StripFormat[]) stripMetadata(bytes, fmt);
  },
};

export const stripAudioTarget: FuzzTarget = {
  name: 'strip-audio',
  async seeds() {
    return [
      buildMp4({ udta: true, c2pa: 'tail', xmp: true, freeData: true, times: true, handlerName: 'x' }),
      buildMp4({ udta: true, c2pa: 'head', co64: true }), buildFragmentedMp4(), buildWav(), buildMp3(), buildMp3(XING_FRAMES),
      buildFlac(), buildOpus(),
    ];
  },
  // Contract: fails closed. Anything it cannot walk throws a plain Error, which is the
  // desired outcome; every format is tried on every input so a mutated magic still
  // reaches each walker. The findings are the runner's classes (recursion, allocation,
  // hangs): container nesting is capped at 8 and every count is clamped to the bytes.
  async invoke(bytes) {
    for (const format of AUDIO_STRIP_FORMATS) {
      try { inspectAudioMetadata(bytes, format); stripAudioMetadata(bytes, format); } catch (err) {
        if (/maximum call stack|invalid (typed )?array length|array buffer allocation|out of memory/i.test((err as Error).message)) throw err;
      }
    }
  },
};

// A fast-start MP4 (moov before mdat) whose moov carries a real trak▸…▸stbl▸stco,
// so mutations reach the chunk-offset patcher - the loop that must clamp a forged
// entry count to what the box physically holds.
function faststartMp4(): Uint8Array {
  const stco = mp4box('stco', u32be(0) /* version/flags */, u32be(2) /* count */, u32be(64), u32be(128));
  const stbl = mp4box('stbl', stco);
  const minf = mp4box('minf', stbl);
  const mdia = mp4box('mdia', minf);
  const trak = mp4box('trak', mdia);
  return concat([
    mp4box('ftyp', bytesOf('isom'), u32be(0), bytesOf('isom'), bytesOf('mp42')),
    mp4box('moov', mp4box('mvhd', new Uint8Array(100)), trak),
    mp4box('mdat', new Uint8Array(64)),
  ]);
}

export const videoMetaTarget: FuzzTarget = {
  name: 'video-meta',
  async seeds() {
    return [tinyMp4(), faststartMp4(), tinyWebm()];
  },
  async invoke(bytes) {
    // Fixed date so the tag bytes are deterministic across runs.
    const tags = videoProvenanceTags({ tool: 'Fuzz', software: 'LollyFuzz' }, new Date(0));
    embedMp4Meta(bytes, tags);
    embedWebmMeta(bytes, tags);
  },
};

const DATA_IMPORT_FIELDS = [{ id: 'name' }, { id: 'value', type: 'number' }, { id: 'on', type: 'boolean' }];
const DATA_IMPORT_SEEDS = [
  'name,value,on\nalpha,1,yes\nbeta,2,no\n"quoted, cell",3,true',
  '[{"name":"a","value":1,"on":true},{"name":"b","value":2}]',
  '{"data":[["a",1],["b",2]]}',
];

// The colour table a standards page prints (plan 380). Each input line becomes a
// positioned line of text, and a line stating a hex gets a chip above the line.
const COLOR_TABLE_SEEDS = [
  'Primary colours\nSpearmint\nC 72 M 0 Y 55 K 0\nHEX #2FB58C\nPMS 3405 C\n\nOcean\nRGB 11 61 92\nPantone 302 C\n',
  'Harbour Blue  C 100 M 75 Y 0 K 0  #005DAA  Pantone 2945 C\nReed\nR 47 G 181 B 140\nSand C: 0% M: 10% Y: 30% K: 5%\n',
];
export const colorTableTarget: FuzzTarget = {
  name: 'color-table',
  async seeds() {
    return COLOR_TABLE_SEEDS.map((s) => new TextEncoder().encode(s));
  },
  async invoke(bytes) {
    const text = new TextDecoder('utf-8').decode(bytes);
    const lines = text.split('\n').map((t, i) => ({ text: t, x: (i % 3) * 120, y: i * 12, w: t.length * 5, h: 10 }));
    const fills = lines.filter((l) => /#[0-9a-f]{6}/i.test(l.text)).map((l, i) => ({
      x: l.x, y: l.y - 50, w: 60, h: 40, hex: '#2fb58c',
      ...(i % 2 ? { source: { space: 'DeviceCMYK', values: [0.72, 0, 0.55, 0] } } : {}),
    }));
    readColorTable([{ page: 1, lines, fills }, { page: 2, lines: [...lines].reverse() }]);
  },
};

export const dataImportTarget: FuzzTarget = {
  name: 'data-import',
  async seeds() {
    return DATA_IMPORT_SEEDS.map((s) => new TextEncoder().encode(s));
  },
  async invoke(bytes) {
    // The shell reads the file to text; junk bytes arrive as replacement chars.
    // "No usable rows" & friends are controlled throws - fine by the runner.
    parseDataRows(new TextDecoder('utf-8').decode(bytes), { fields: DATA_IMPORT_FIELDS });
  },
};

const BRAND_TOKEN_SEED = JSON.stringify({
  global: { color: { primary: { $value: '#4f84ba', $type: 'color' } } },
  $themes: [{ name: 'Default', selectedTokenSets: { global: 'enabled' } }],
  $metadata: { tokenSetOrder: ['global'] },
});
const BRAND_MANIFEST_SEED = JSON.stringify({
  type: 'penpot/export-files', files: [{ id: 'seed', features: ['design-tokens/v1'] }],
});
const BRAND_PAGE_SEED = JSON.stringify({
  type: 'text', fills: [{ fillColor: '#4f84ba' }],
  appliedTokens: { fill: 'global.color.primary' },
  content: { children: [{ text: 'Lolly', fills: [{ fillColor: '#ffffff' }], fontId: 'Inter' }] },
});

export const brandReferenceTarget: FuzzTarget = {
  name: 'brand-reference',
  async seeds() {
    return ['<style>body{color:#123456;font-size:18px;border-radius:12px}</style>', JSON.stringify({ version: 1, mode: 'computed', sampled: 1, values: [{ property: 'font-size', value: '24px', count: 1 }] })].map(s => new TextEncoder().encode(s));
  },
  async invoke(bytes) {
    const text = new TextDecoder().decode(bytes);
    extractSite({ html: text, cssTexts: [text] });
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { return; }
    readBrandStyleEvidence(parsed);
    summarizeBrandStyles('declared', parsed);
    coerceTokensDoc(contextTokens(parsed));
  },
};

/** A small design system in the colour-role model: two looks, two colourways, a role with a binding. */
const COLOUR_ROLE_SEED = JSON.stringify({
  $metadata: { tokenSetOrder: ['light', 'dark', 'colourway/a', 'colourway/b'] },
  $themes: [
    { id: 'light', name: 'light', selectedTokenSets: { light: 'enabled' } },
    { id: 'dark', name: 'dark', selectedTokenSets: { dark: 'enabled' } },
    { id: 'a', name: 'A', group: 'colourway', selectedTokenSets: { 'colourway/a': 'enabled' }, $extensions: { 'com.suse.lolly': { axis: { kind: 'colourway', canonical: true } } } },
    { id: 'b', name: 'B', group: 'colourway', selectedTokenSets: { 'colourway/b': 'enabled' }, $extensions: { 'com.suse.lolly': { axis: { kind: 'colourway' } } } },
  ],
  light: { color: { $type: 'color', semantic: { primary: { $value: '{color.colourway.light.primary}' }, 'on-primary': { $value: '{color.colourway.light.on-primary}' }, secondary: { $value: '{color.colourway.light.secondary}' }, main: { $value: '{color.colourway.light.main}' } } } },
  dark: { color: { $type: 'color', semantic: { primary: { $value: '{color.colourway.dark.primary}' }, 'on-primary': { $value: '{color.colourway.dark.on-primary}' }, secondary: { $value: '{color.colourway.dark.secondary}' }, main: { $value: '{color.colourway.dark.main}' } } } },
  'colourway/a': { color: { $type: 'color', colourway: { light: { main: { $value: '#102030' }, primary: { $value: '{color.colourway.light.main}' }, 'on-primary': { $value: '#ffffff' }, secondary: { $value: '#334455' } }, dark: { main: { $value: '{color.colourway.light.main}' }, primary: { $value: '{color.colourway.dark.main}' }, 'on-primary': { $value: '#ffffff' }, secondary: { $value: '#556677' } } } } },
  'colourway/b': { color: { $type: 'color', colourway: { light: { main: { $value: '#203040' }, primary: { $value: '{color.colourway.light.main}' }, 'on-primary': { $value: '#ffffff' }, secondary: { $value: '#445566' } }, dark: { main: { $value: '#a0b0c0' }, primary: { $value: '{color.colourway.dark.main}' }, 'on-primary': { $value: '#000000' }, secondary: { $value: '#667788' } } } } },
  $extensions: { 'com.suse.lolly': { brandSystem: { schemaVersion: 1, id: 'fuzz', label: 'Fuzz', roles: [{ id: 'main', label: 'Main', group: 'colourway', resources: [{ type: 'token', path: 'color.semantic.main' }] }], bindings: [{ id: 'lead', roleId: 'main', consumer: { slot: 'primary' } }], rules: [] } } },
});

export const brandImportTarget: FuzzTarget = {
  name: 'brand-import',
  async seeds() {
    const enc = new TextEncoder();
    return [BRAND_TOKEN_SEED, BRAND_MANIFEST_SEED, BRAND_PAGE_SEED, COLOUR_ROLE_SEED].map((seed) => enc.encode(seed));
  },
  async invoke(bytes) {
    const enc = new TextEncoder();
    const fixedManifest = enc.encode(BRAND_MANIFEST_SEED);
    const fixedToken = enc.encode(BRAND_TOKEN_SEED);

    // Reach malformed token JSON and malformed manifest JSON independently.
    extractPenpotProject({ 'manifest.json': fixedManifest, 'files/seed/tokens.json': bytes });
    extractPenpotProject({ 'manifest.json': bytes, 'files/seed/tokens.json': fixedToken });

    // The same part shape feeds both Penpot page censuses.
    const pages = { 'manifest.json': fixedManifest, 'files/seed/pages/p1/s1.json': bytes };
    scanPenpotUsage(pages);
    scanPenpotAppliedTokens(pages);

    // For valid JSON mutations, also hit the already-parsed container shapes.
    let parsed: unknown;
    try { parsed = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return; } // JSON.parse is the transport decoder, not the target.
    coerceTokensDoc(parsed);
    assembleTokenSetFiles({ 'mutated.json': parsed });

    // A token file's colour roles: the reader and every edit take the same untrusted document.
    readColourRoles(parsed);
    colourRoleTable(parsed);
    colourRolesBrief(parsed);
    addColourRole(parsed, { label: 'Fuzz', value: '#123456' });
    bindRole(parsed, 'primary', 'main');
    unbindRole(parsed, 'primary');
    removeColourRole(parsed, 'main', { release: true });
    setRoleValue(parsed, { roleId: 'main', mode: 'light', value: '#123456' });
    addColourway(parsed, { id: 'fuzz', name: 'Fuzz', values: {
      light: { primary: '#111111', 'on-primary': '#ffffff', secondary: '#222222' },
      dark: { primary: '#333333', 'on-primary': '#000000', secondary: '#444444' },
    } });
    colourwayRolesOf(parsed);
  },
};

export const tarReadTarget: FuzzTarget = {
  name: 'tar-read',
  async seeds() {
    const enc = new TextEncoder();
    const tar = packTar([
      { name: 'tokens.json', data: enc.encode(BRAND_TOKEN_SEED) },
      { name: 'assets/logo.svg', data: enc.encode('<svg viewBox="0 0 1 1"/>') },
    ]);
    return [tar, gzip(tar)];
  },
  async invoke(bytes) {
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) readTarGz(bytes);
    else readTar(bytes);
  },
};

export const epubReadTarget: FuzzTarget = {
  name: 'epub-read',
  async seeds() {
    return [
      writeEpub({
        title: 'Brand handbook',
        chapters: [{ title: 'Voice', xhtml: '<h1>Voice</h1><p>Warm, clear and <strong>exact</strong>.</p>' }],
      }),
      writeEpub({
        title: 'Malformed prose',
        chapters: [{ title: 'Tags', xhtml: '<strong>'.repeat(8_000) }],
      }),
    ];
  },
  async invoke(bytes) {
    readEpub(bytes);
  },
};

const FUZZ_MINIMAL_JPEG = Uint8Array.of(0xff, 0xd8, 0xff, 0xd9);
const FUZZ_GAIN_META: GainMapMeta = {
  channels: 1,
  gainMapMin: 0,
  gainMapMax: 2,
  gamma: 1,
  offsetSdr: 0,
  offsetHdr: 0,
  hdrCapacityMin: 0,
  hdrCapacityMax: 2,
  baseRendition: 'sdr',
  useBaseColorSpace: true,
};

export const jpegStructureTarget: FuzzTarget = {
  name: 'jpeg-structure',
  async seeds() {
    return [
      FUZZ_MINIMAL_JPEG,
      assembleGainMapJpeg(FUZZ_MINIMAL_JPEG, FUZZ_MINIMAL_JPEG, FUZZ_GAIN_META),
    ];
  },
  async invoke(bytes) {
    const scan = scanJpegSegments(bytes);
    for (const segment of scan?.segments ?? []) jpegSegmentBody(bytes, segment);
    findJpegSegment(bytes, 0xe2, JPEG_APP_IDS.MPF);
    findJpegSegments(bytes, 0xe1);
    const app = buildJpegSegment(0xe1, bytes.subarray(0, Math.min(bytes.length, 256)));
    if (app) insertJpegSegments(bytes, [app], { replace: true });
    repairMpfOffsets(bytes);
    assembleGainMapJpeg(bytes, FUZZ_MINIMAL_JPEG, FUZZ_GAIN_META);
  },
};

function fuzzIcoFromPng(png: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(22 + png.length);
  const dv = new DataView(out.buffer);
  dv.setUint16(2, 1, true);
  dv.setUint16(4, 1, true);
  out[6] = width === 256 ? 0 : width;
  out[7] = height === 256 ? 0 : height;
  dv.setUint16(10, 1, true);
  dv.setUint16(12, 32, true);
  dv.setUint32(14, png.length, true);
  dv.setUint32(18, 22, true);
  out.set(png, 22);
  return out;
}

function fuzzStillWebp(width: number, height: number): Uint8Array {
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  const payload = Uint8Array.of(0x2f, bits & 0xff, (bits >>> 8) & 0xff, (bits >>> 16) & 0xff, (bits >>> 24) & 0xff, 0xde, 0xad);
  const out = new Uint8Array(20 + payload.length + (payload.length & 1));
  out.set(bytesOf('RIFF'), 0);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  out.set(bytesOf('WEBPVP8 '), 8);
  new DataView(out.buffer).setUint32(16, payload.length, true);
  out.set(payload, 20);
  return out;
}

export const rasterDecodeTarget: FuzzTarget = {
  name: 'raster-decode',
  async seeds() {
    const rgba = Uint8Array.of(
      255, 0, 0, 255, 0, 255, 0, 255,
      0, 0, 255, 255, 255, 255, 255, 128,
    );
    const png = packPng(rgba, { width: 2, height: 2, channels: 4, depth: 8 });
    const webp = fuzzStillWebp(2, 2);
    return [
      encodeBmp(rgba, 2, 2),
      fuzzIcoFromPng(png, 2, 2),
      packApng([png, png], { delayMs: [40, 80] }),
      packWebpAnim([webp, webp], { delayMs: [40, 80], width: 2, height: 2 }),
    ];
  },
  async invoke(bytes) {
    if (bytes[0] === 0x42) decodeBmp(bytes);
    else if (bytes[0] === 0x00) decodeIco(bytes);
    else if (bytes[0] === 0x89) demuxApng(bytes);
    else demuxWebpAnim(bytes);
  },
};

function derivedPdfNodes(bytes: Uint8Array): PdfNode[] {
  const nodes: PdfNode[] = [];
  const count = Math.min(64, Math.ceil(bytes.length / 8));
  for (let i = 0; i < count; i++) {
    const at = i * 8;
    const pick = (offset: number): number => bytes[(at + offset) % Math.max(1, bytes.length)] ?? 0;
    const x = pick(1) - 128;
    const y = pick(2) - 128;
    const w = Math.max(1, pick(3));
    const h = Math.max(1, pick(4));
    const variant = pick(0) % 4;
    if (variant === 0) {
      nodes.push({
        kind: 'text', x, y, w, h, rot: (pick(5) % 21) - 10,
        fontSize: Math.max(1, pick(6) % 48), text: `run ${i} ${pick(7)}`,
        mcid: pick(7) % 8,
      });
    } else if (variant === 1) {
      nodes.push({ kind: 'box', x, y, w, h, rot: pick(5) % 45, shape: pick(6) & 1 ? 'ellipse' : 'rect', fill: `#${pick(7).toString(16).padStart(2, '0')}4466` });
    } else if (variant === 2) {
      nodes.push({
        kind: 'image', x, y, w, h, rot: 0,
        _vectorPath: `M${x} ${y}L${x + w} ${y}C${x + w} ${y + h} ${x} ${y + h} ${x} ${y}Z`,
        _vectorFill: '#336699',
        ...(pick(5) & 1 ? { _clips: [{ d: `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}Z`, evenOdd: false }] } : {}),
      });
    } else {
      nodes.push({ kind: 'image', x, y, w, h, rot: 0, _imageXObject: `im${pick(7) % 4}` });
    }
  }
  return nodes;
}

export const pdfDerivedTarget: FuzzTarget = {
  name: 'pdf-derived',
  async seeds() {
    return [bytesOf('positioned text, vector paths, clips, images and covers')];
  },
  async invoke(bytes) {
    const nodes = derivedPdfNodes(bytes);
    pdfNodesToSvg(nodes, { width: 400, height: 300 });
    cullPdfNodes(nodes, { x: 0, y: 0, width: 200, height: 150 });
    for (const node of nodes) pdfNodeExtent(node);
    const page = extractPageText(nodes, {
      width: 400,
      height: 300,
      tagged: [{ type: 'P', mcids: [0, 1, 2, 3] }],
    });
    joinPageText([page]);
    findVectorArtwork(nodes, { width: 400, height: 300 });
    const hidden = findHiddenText(nodes);
    findHiddenTextInPages([nodes]);
    describeHiddenText(hidden);
  },
};

// ── pptx fixtures (mirroring tests/pptx-read.test.ts + tests/pptx-patch.test.ts;
//    each seed stays small - mutants past 64 KB escape the hang assertion) ─────

// jsdom stands in for the shell's native DOMParser - built ONCE at module scope
// (a JSDOM window is far too expensive to build per invoke).
const jsdomWin = new JSDOM('').window;
const jsdomParser = new jsdomWin.DOMParser();
const parseXml = (xml: string): Document => jsdomParser.parseFromString(xml, 'application/xml') as unknown as Document;

const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const READ_PRESENTATION = `${XML_DECL}<p:presentation xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}">` +
  `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
  `<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>` +
  `<p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`;

const READ_PRESENTATION_RELS = `${XML_DECL}<Relationships xmlns="${NS_PKG_REL}">` +
  `<Relationship Id="rId1" Type="${NS_R}/slideMaster" Target="slideMasters/slideMaster1.xml"/>` +
  `<Relationship Id="rId2" Type="${NS_R}/slide" Target="slides/slide1.xml"/>` +
  `<Relationship Id="rId3" Type="${NS_R}/theme" Target="theme/theme1.xml"/></Relationships>`;

const READ_THEME = `${XML_DECL}<a:theme xmlns:a="${NS_A}" name="FuzzTheme"><a:themeElements>` +
  `<a:clrScheme name="Fuzz">` +
  `<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>` +
  `<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>` +
  `<a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2>` +
  `<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>` +
  `<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>` +
  `<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>` +
  `<a:fontScheme name="Fuzz">` +
  `<a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>` +
  `<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>` +
  `<a:fmtScheme name="Fuzz"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst></a:fmtScheme>` +
  `</a:themeElements></a:theme>`;

// spTree carries a text box, a rect, a picture, a table, and a grouped ellipse - 
// every node kind the reader emits, so mutation reaches every branch.
const READ_SLIDE = `${XML_DECL}<p:sld xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"><p:cSld><p:spTree>` +
  `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
  `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm></p:grpSpPr>` +
  `<p:sp><p:nvSpPr><p:cNvPr id="2" name="TextBox 1"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>` +
  `<p:spPr><a:xfrm rot="5400000"><a:off x="838200" y="365125"/><a:ext cx="2743200" cy="1143000"/></a:xfrm>` +
  `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
  `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1800" b="1">` +
  `<a:solidFill><a:schemeClr val="accent1"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>Hello</a:t></a:r></a:p></p:txBody></p:sp>` +
  `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Rect 2"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
  `<p:spPr><a:xfrm><a:off x="4000000" y="2000000"/><a:ext cx="1000000" cy="500000"/></a:xfrm>` +
  `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill>` +
  `<a:ln w="12700"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:ln></p:spPr>` +
  `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>` +
  `<p:pic><p:nvPicPr><p:cNvPr id="4" name="Pic 3"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>` +
  `<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
  `<p:spPr><a:xfrm><a:off x="100" y="200"/><a:ext cx="300" cy="400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>` +
  `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="5" name="Table 4"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>` +
  `<p:xfrm><a:off x="500000" y="3000000"/><a:ext cx="2000000" cy="800000"/></p:xfrm>` +
  `<a:graphic><a:graphicData uri="${NS_A}/table"><a:tbl><a:tblPr firstRow="1"/>` +
  `<a:tblGrid><a:gridCol w="1000000"/><a:gridCol w="1000000"/></a:tblGrid>` +
  `<a:tr h="400000"><a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-US"/><a:t>A1</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc>` +
  `<a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-US"/><a:t>B1</a:t></a:r></a:p></a:txBody><a:tcPr/></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>` +
  `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="6" name="Group 5"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
  `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="100" cy="100"/><a:chOff x="0" y="0"/><a:chExt cx="100" cy="100"/></a:xfrm></p:grpSpPr>` +
  `<p:sp><p:nvSpPr><p:cNvPr id="7" name="Oval"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
  `<p:spPr><a:xfrm><a:off x="10" y="20"/><a:ext cx="30" cy="40"/></a:xfrm>` +
  `<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom><a:solidFill><a:schemeClr val="accent2"/></a:solidFill></p:spPr></p:sp></p:grpSp>` +
  `</p:spTree></p:cSld></p:sld>`;

const READ_SLIDE_RELS = `${XML_DECL}<Relationships xmlns="${NS_PKG_REL}">` +
  `<Relationship Id="rId1" Type="${NS_R}/notesSlide" Target="../notesSlides/notesSlide1.xml"/>` +
  `<Relationship Id="rId2" Type="${NS_R}/image" Target="../media/image1.png"/></Relationships>`;

const READ_NOTES = `${XML_DECL}<p:notes xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"><p:cSld><p:spTree>` +
  `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>` +
  `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/>` +
  `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Speaker note</a:t></a:r></a:p></p:txBody></p:sp>` +
  `</p:spTree></p:cSld></p:notes>`;

const PPTX_READ_PARTS: PptxParts = {
  'ppt/presentation.xml': READ_PRESENTATION,
  'ppt/_rels/presentation.xml.rels': READ_PRESENTATION_RELS,
  'ppt/theme/theme1.xml': READ_THEME,
  'ppt/slides/slide1.xml': READ_SLIDE,
  'ppt/slides/_rels/slide1.xml.rels': READ_SLIDE_RELS,
  'ppt/notesSlides/notesSlide1.xml': READ_NOTES,
  'ppt/media/image1.png': Uint8Array.of(0x89, 0x50, 0x4e, 0x47),
};
const PPTX_READ_SLOTS = [
  'ppt/presentation.xml', 'ppt/_rels/presentation.xml.rels', 'ppt/theme/theme1.xml',
  'ppt/slides/slide1.xml', 'ppt/slides/_rels/slide1.xml.rels',
] as const;

/** A slide with a freeform (moveTo, lnTo, cubicBezTo, quadBezTo, a full-turn arcTo, close) and an SVG picture (plan 275 decision 32). */
const READ_VECTOR_SLIDE = `${XML_DECL}<p:sld xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"><p:cSld><p:spTree>` +
  `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>` +
  `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Freeform"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>` +
  `<a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="457200"/></a:xfrm>` +
  `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>` +
  `<a:path w="100" h="100"><a:moveTo><a:pt x="0" y="0"/></a:moveTo><a:lnTo><a:pt x="100" y="0"/></a:lnTo>` +
  `<a:cubicBezTo><a:pt x="100" y="50"/><a:pt x="50" y="100"/><a:pt x="0" y="100"/></a:cubicBezTo>` +
  `<a:quadBezTo><a:pt x="0" y="50"/><a:pt x="10" y="10"/></a:quadBezTo><a:arcTo wR="20" hR="10" stAng="0" swAng="21600000"/><a:close/></a:path>` +
  `<a:path fill="none" stroke="0"><a:moveTo><a:pt x="5" y="5"/></a:moveTo><a:lnTo><a:pt x="95" y="95"/></a:lnTo></a:path>` +
  `</a:pathLst></a:custGeom><a:solidFill><a:srgbClr val="30BA78"><a:alpha val="40000"/></a:srgbClr></a:solidFill></p:spPr></p:sp>` +
  `<p:pic><p:nvPicPr><p:cNvPr id="3" name="vector"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"><a:extLst>` +
  `<a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="rId2"/></a:ext>` +
  `</a:extLst></a:blip></p:blipFill><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="914400"/></a:xfrm></p:spPr></p:pic>` +
  `</p:spTree></p:cSld></p:sld>`;

export const pptxReadTarget: FuzzTarget = {
  name: 'pptx-read',
  async seeds() {
    const enc = new TextEncoder();
    return [READ_PRESENTATION, READ_PRESENTATION_RELS, READ_THEME, READ_SLIDE, READ_SLIDE_RELS, READ_NOTES, READ_VECTOR_SLIDE].map((s) => enc.encode(s));
  },
  // Contract (file-metadata precedent): never throws - a hostile part degrades
  // to defaults/no nodes, so the only findings are hang/alloc/stack-overflow.
  async invoke(bytes) {
    for (const slot of PPTX_READ_SLOTS) readPptx({ ...PPTX_READ_PARTS, [slot]: bytes }, parseXml);
    isPptx({ 'ppt/presentation.xml': bytes });
  },
};

const PATCH_THEME = `${XML_DECL}<a:theme xmlns:a="${NS_A}" name="Office"><a:themeElements>` +
  `<a:clrScheme name="Office">` +
  `<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>` +
  `<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>` +
  `<a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2>` +
  `<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>` +
  `<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>` +
  `<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>` +
  `<a:fontScheme name="Office">` +
  `<a:majorFont><a:latin typeface="Calibri Light" panose="020F0302020204030204"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>` +
  `<a:minorFont><a:latin typeface="Calibri" panose="020F0502020204030204"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>` +
  `<a:fmtScheme name="Office"><a:fillStyleLst/><a:lnStyleLst/><a:effectStyleLst/><a:bgFillStyleLst/></a:fmtScheme>` +
  `</a:themeElements></a:theme>`;

const PATCH_SLIDE = `${XML_DECL}<p:sld xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}">` +
  `<p:cSld><p:spTree><p:sp><p:spPr>` +
  `<a:solidFill><a:schemeClr val="accent1"/></a:solidFill>` +
  `<a:ln><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></a:ln>` +
  `</p:spPr><p:txBody><a:p><a:r><a:rPr lang="en-US"><a:latin typeface="Arial"/><a:cs typeface="Arial"/></a:rPr><a:t>Hi &amp; bye</a:t></a:r></a:p></p:txBody>` +
  `</p:sp></p:spTree></p:cSld></p:sld>`;

const PATCH_CHART = `${XML_DECL}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="${NS_A}">` +
  `<c:chart><c:plotArea><c:ser><c:spPr><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></c:spPr></c:ser></c:plotArea></c:chart>` +
  `<c:txPr><a:p><a:pPr><a:defRPr><a:latin typeface="Arial"/></a:defRPr></a:pPr></a:p></c:txPr></c:chartSpace>`;

const PATCH_PRESENTATION = `${XML_DECL}<p:presentation xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}" embedTrueTypeFonts="1">` +
  `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
  `<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>` +
  `<p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/>` +
  `<p:embeddedFontLst><p:embeddedFont><p:font typeface="MyBrandFont"/><p:regular r:id="rId5"/></p:embeddedFont></p:embeddedFontLst>` +
  `<p:defaultTextStyle><a:lvl1pPr><a:defRPr><a:latin typeface="Arial"/></a:defRPr></a:lvl1pPr></p:defaultTextStyle></p:presentation>`;

const PATCH_PRES_RELS = `${XML_DECL}<Relationships xmlns="${NS_PKG_REL}">` +
  `<Relationship Id="rId1" Type="${NS_R}/slideMaster" Target="slideMasters/slideMaster1.xml"/>` +
  `<Relationship Id="rId2" Type="${NS_R}/slide" Target="slides/slide1.xml"/>` +
  `<Relationship Id="rId5" Type="${NS_R}/font" Target="fonts/font1.fntdata"/></Relationships>`;

const PATCH_CONTENT_TYPES = `${XML_DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
  `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
  `<Default Extension="xml" ContentType="application/xml"/>` +
  `<Default Extension="fntdata" ContentType="application/x-fontdata"/>` +
  `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>` +
  `<Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`;

const PPTX_PATCH_PARTS: PartMap = {
  '[Content_Types].xml': PATCH_CONTENT_TYPES,
  'ppt/presentation.xml': PATCH_PRESENTATION,
  'ppt/_rels/presentation.xml.rels': PATCH_PRES_RELS,
  'ppt/theme/theme1.xml': PATCH_THEME,
  'ppt/slides/slide1.xml': PATCH_SLIDE,
  'ppt/charts/chart1.xml': PATCH_CHART,
  'ppt/fonts/font1.fntdata': Uint8Array.of(0x4c, 0x50, 0x00, 0x01),
  'ppt/media/image1.png': Uint8Array.of(0x89, 0x50, 0x4e, 0x47),
};
// Built once, fully deterministic (mirrors tests/pptx-patch.test.ts PLAN).
const PPTX_PATCH_PLAN: RebrandPlan = {
  theme: { dk1: '101010', accent1: '112233', majorFont: 'Poppins', minorFont: 'Inter' },
  colorMap: new Map([['FF0000', '00FF00'], ['5B9BD5', '999999'], ['4472C4', '112233']]),
  fontMap: new Map([['Arial', 'Helvetica'], ['Calibri', 'Roboto']]),
  dropEmbeddedFonts: true,
};
const PPTX_PATCH_SLOTS = [
  'ppt/theme/theme1.xml', 'ppt/slides/slide1.xml', 'ppt/presentation.xml',
  'ppt/_rels/presentation.xml.rels', '[Content_Types].xml', 'ppt/charts/chart1.xml',
] as const;

export const pptxPatchTarget: FuzzTarget = {
  name: 'pptx-patch',
  async seeds() {
    const enc = new TextEncoder();
    return [PATCH_THEME, PATCH_SLIDE, PATCH_CHART, PATCH_PRESENTATION, PATCH_PRES_RELS, PATCH_CONTENT_TYPES].map((s) => enc.encode(s));
  },
  // Contract (file-metadata precedent): never throws - an unmatched/hostile
  // pattern passes through verbatim, so the only findings are hang/alloc/stack.
  async invoke(bytes) {
    for (const slot of PPTX_PATCH_SLOTS) rebrandPptxParts({ ...PPTX_PATCH_PARTS, [slot]: bytes }, PPTX_PATCH_PLAN);
  },
};

// The web bridge's consumer surface over the same parsers: capped zip inflation
// (inflatePptx) + inspect end-to-end, on whole zipped decks rather than bare
// parts. inspect NEVER throws by contract - hostile bytes must resolve ok:false
// - so ANY throw is a finding, alongside the runner's hang/alloc classes (the
// zip-bomb caps). rebrand's inflatePptx throws are its committed-file contract,
// not exercised here. Built at module scope, reusing pptx-read's jsdom adapter.
const pptxBridgeApi = createPptxAPI({ parseXml });

function zipParts(parts: Record<string, string | Uint8Array>): Uint8Array {
  const enc = new TextEncoder();
  const files: Record<string, Uint8Array> = {};
  for (const [path, v] of Object.entries(parts)) files[path] = typeof v === 'string' ? enc.encode(v) : v;
  return zipSync(files);
}

export const pptxBridgeTarget: FuzzTarget = {
  name: 'pptx-bridge',
  async seeds() {
    // Two small VALID zipped decks from the existing fixture part maps (~1-2 KB
    // each zipped), so mutation reaches both the zip framing and the XML inside.
    return [zipParts(PPTX_READ_PARTS), zipParts(PPTX_PATCH_PARTS)];
  },
  async invoke(bytes) {
    looksLikePptxFile({ name: 'x.pptx' });
    await pptxBridgeApi.inspect(bytes);
  },
};

// ── der-read: the shared DER/ASN.1 TLV walker ─────────────────────────────────
//
// Under every certificate and signature path (c2pa-verify.ts, x509.ts, seal.ts),
// and its own header says the DER it eats "comes straight out of attacker-
// controlled files". Contract: throws PROMPTLY on truncation or a length that
// overruns - so a controlled throw is the desired outcome and the findings are
// the runner's hang / stack / alloc classes.

// Bounds THIS harness's tree walk, not the parser: der-read is iterative (one
// level per derChildren call), so the recursion here would be ours. A hostile
// TLV soup can declare a huge number of 2-byte children.
const DER_MAX_NODES = 20_000;

/** Walk the whole TLV tree depth-first (explicit stack) via the real
 *  derTlv/derChildren - the same pair every certificate path uses. */
function walkDer(b: Uint8Array): void {
  const stack: DerTlv[] = [derTlv(b, 0)];
  let visited = 0;
  while (stack.length && visited++ < DER_MAX_NODES) {
    const t = stack.pop()!;
    if (t.tag & 0x20) for (const c of derChildren(b, t)) stack.push(c); // constructed bit
  }
}

export const derReadTarget: FuzzTarget = {
  name: 'der-read',
  async seeds() {
    // Real v3 certificates (deep, many-branch SEQUENCEs) plus real
    // ECDSA-Sig-Values, which is the other shape the walker is handed.
    const out: Uint8Array[] = [];
    const signer = await generateSigner();
    out.push(signer.certDer);
    out.push((await generateCaRoot()).certDer);
    for (const half of [32, 48, 66]) {
      const raw = new Uint8Array(half * 2).fill(0x7f);
      raw[0] = 0x00; // exercise the sign-pad strip on the r half
      out.push(ecdsaRawToDer(raw));
    }
    return out;
  },
  // Whole-tree walk first, conversion second. Not the other way round: a
  // certificate is a SEQUENCE whose first child is constructed, so
  // ecdsaDerToRaw rejects it immediately as "not an ECDSA-Sig-Value" - running
  // it first would throw before the walker ever saw the cert seeds.
  async invoke(bytes) {
    walkDer(bytes);
    for (const size of [32, 48, 66]) ecdsaDerToRaw(bytes, size);
  },
};

// ── c2pa-extract / c2pa-containers ────────────────────────────────────────────
//
// One signer built once for every c2pa seed below: keygen per seeds() call would
// dominate the run, and the placement/extraction paths under test are not
// cryptographic (c2pa-extract.ts does no crypto at all, by design).
let sharedSignerPromise: Promise<Signer> | null = null;
const sharedSigner = (): Promise<Signer> => (sharedSignerPromise ??= generateSigner());

/** Real JUMBF manifest stores, lifted back out of freshly credentialed files. */
async function manifestStoreSeeds(): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  const signer = await sharedSigner();
  for (const [bytes, fmt] of [[tinyPng(), 'png'], [tinyJpeg(), 'jpg'], [tinyMp4(), 'mp4']] as const) {
    const stamped = await embedC2pa(bytes, fmt, { title: 'Fuzz', claimGenerator: 'LollyFuzz/1.0', signer });
    const ex = extractC2paStore(stamped);
    if (ex) out.push(ex.store);
  }
  if (!out.length) throw new Error('c2pa seed corpus is empty - embedC2pa/extractC2paStore broke');
  return out;
}
// Built once: the container target needs A store to splice, and re-embedding per
// iteration would make signing, not the container walk, the thing being measured.
let storeSeedsPromise: Promise<Uint8Array[]> | null = null;
const cachedStoreSeeds = (): Promise<Uint8Array[]> => (storeSeedsPromise ??= manifestStoreSeeds());

export const c2paExtractTarget: FuzzTarget = {
  name: 'c2pa-extract',
  async seeds() {
    return cachedStoreSeeds();
  },
  // Mixed contracts, deliberately exercised together on the same bytes:
  // parseC2paStore THROWS with a specific message on a store it can't read
  // (fine - the runner ignores controlled throws), while collectActionChain and
  // prepareC2paIngredientFromStore must NEVER throw (a display nicety and an
  // ingest helper), so any escape from those two is itself a finding.
  //
  // Ordered so the never-throw pair runs first: parseC2paStore is last because a
  // controlled throw from it would otherwise skip them. (bmffTopBoxes, the other
  // exported walker here, is reached on mutated MP4s through the c2pa-verify and
  // c2pa-containers targets - swallowing its throw to also call it here would
  // hide exactly the classes this harness exists to catch.)
  async invoke(bytes) {
    collectActionChain(bytes);
    prepareC2paIngredientFromStore(bytes, 'png');
    sniffFormat(bytes);
    parseC2paStore(bytes);
  },
};

// Attach format per sniffed container, so a mutated seed reaches the placer that
// actually walks its grammar (the shell knows the format from the asset; a
// header-mutated file that sniffs as nothing still gets fed to a placer).
// ('pdf' is absent on purpose - it routes to embedC2paInPdf, not a placer; so
// are the C2PA 2.4 text bindings 'html'/'code'/'text', which are READ-only - no
// container in c2pa-containers.ts can place one. A missing key falls through to
// the 'png' default below, which is the intent for every unplaceable sniff.)
//
// The exclusion is spelled out rather than `Partial<>` ON PURPOSE: this type is
// a GUARD. Adding a placeable format to SniffFormat without adding its placer
// row has to be a compile error - under `Partial<>` it is silent, and the new
// format gets fuzzed against the PNG placer forever.
const ATTACH_FORMAT: Record<Exclude<SniffFormat, 'pdf' | 'html' | 'code' | 'text'>, string> = {
  png: 'png', jpeg: 'jpg', gif: 'gif', svg: 'svg',
  tiff: 'tiff', webp: 'webp', avif: 'avif', mp4: 'mp4', webm: 'webm', mkv: 'webm', mp3: 'mp3',
  wav: 'wav', ogg: 'opus', flac: 'flac',
};

export const c2paContainersTarget: FuzzTarget = {
  name: 'c2pa-containers',
  async seeds() {
    return [
      tinyPng(), tinyJpeg(), tinyGif(2), tinySvg(), tinyWebp(), tinyMp4(), faststartMp4(), tinyWebm(), tinyMp3(),
      packTiff(new Uint8Array(3), { width: 1, height: 1 }),
      buildTestPdf(),
    ];
  },
  // The PLACEMENT side: splicing a store into a container means walking that
  // container's grammar (PNG chunks, JPEG segments, GIF blocks, RIFF/TIFF IFDs,
  // BMFF boxes, EBML elements, PDF xref). Contract: throws on a container it
  // refuses to modify - so only hang / stack / alloc are findings.
  async invoke(bytes) {
    const store = (await cachedStoreSeeds())[0]!;
    const fmt = sniffFormat(bytes);
    if (fmt === 'pdf') { await embedC2paInPdf(bytes, { title: 'Fuzz', signer: await sharedSigner() }); return; }
    // Own keys only, and the cast is confined to this one lookup so the map's
    // exhaustiveness guard above keeps its teeth.
    const placer = fmt && Object.hasOwn(ATTACH_FORMAT, fmt) ? ATTACH_FORMAT[fmt as keyof typeof ATTACH_FORMAT] : undefined;
    attachC2paStore(bytes, placer || 'png', store);
  },
};

// ── url-pack: the `z` param decoder ───────────────────────────────────────────
//
// The one module whose ENTIRE input is a public URL param, and whose threat is a
// DEFLATE bomb (raw DEFLATE expands ~1000×), bounded by MAX_TOKEN = 64 KB and
// MAX_UNPACKED = 256 KB. unpackToken catches its own failures and returns null,
// so the observable classes here are hang and stack overflow - a swallowed
// allocation error would show up as the cap doing its job, which is the point.
const URL_PACK_QUERIES = [
  'background=336699&theme=dark&format=png',
  `boxes=${new Array(40).fill('10,20,120,60,ff0000,Hello').join('~')}&format=svg&w=1200&h=630`,
  'text=' + encodeURIComponent('a'.repeat(4000)),
];

/** A DEFLATE bomb token: valid framing, ~11 KB of base64url that inflates to
 *  8 MB, so it trips MAX_UNPACKED (256 KB) rather than the token cap. Hand-built because packQuery refuses to mint one
 *  (its encode cap is symmetric with the decode cap, by design). Same intent as
 *  TOUNICODE_WIDE_SEED above: put the hostile shape in reach of the mutators. */
function urlPackBombToken(): string {
  const deflated = deflateRawSync(new Uint8Array(8 * 1024 * 1024), { level: 9 });
  let bin = '';
  for (const b of deflated) bin += String.fromCharCode(b);
  return '1' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** base64url-encode, matching what packQuery emits (unpadded, -/_ alphabet). */
function base64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const urlPackTarget: FuzzTarget = {
  name: 'url-pack',
  // Two kinds of seed, because the interesting code sits behind a strict
  // alphabet check. Byte mutators produce mostly non-base64 text, so a mutated
  // TOKEN is refused before decoding ~80% of the time - good coverage of the
  // validator, almost none of the inflater. So the raw DEFLATE payload of each
  // token (and of the bomb) is seeded too, and invoke() reads every buffer BOTH
  // ways; a mutated payload re-wrapped in valid framing lands squarely on the
  // inflater and the MAX_UNPACKED cap behind it.
  async seeds() {
    const out: Uint8Array[] = [];
    for (const q of URL_PACK_QUERIES) {
      const token = await packQuery(q);
      if (!token) continue;
      out.push(bytesOf(token));
      out.push(Uint8Array.from(atob(token.slice(1).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    }
    const bomb = urlPackBombToken();
    out.push(bytesOf(bomb));
    out.push(Uint8Array.from(atob(bomb.slice(1).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    if (!out.length) throw new Error('url-pack seed corpus is empty - packQuery returned null');
    return out;
  },
  async invoke(bytes) {
    // (1) as a `z` value straight off the URL. latin1 keeps every mutated byte a
    // distinct char, so base64url validation sees exactly what was pasted.
    let token = '';
    for (let i = 0; i < bytes.length; i++) token += String.fromCharCode(bytes[i]!);
    await unpackToken(token);
    // The param-splicing wrapper, with a rider param so the re-emit path runs.
    const query = `z=${encodeURIComponent(token)}&format=png`;
    hasPackedState(query);
    await expandQuery(query);
    // (2) as the DEFLATE payload of a well-formed token - the mutated bytes reach
    // the decompressor itself rather than dying at the alphabet check.
    await unpackToken(`1${base64Url(bytes)}`);
  },
};

// ── wav: the RIFF/WAVE container walker ───────────────────────────────────────

/** A valid WAV. `extensible` wraps the tag in a WAVE_FORMAT_EXTENSIBLE GUID. */
function wavFile(tag: number, channels: number, bits: number, frames: number, extensible = false): Uint8Array {
  const rate = 8000;
  const bytesPerSample = bits >> 3;
  const blockAlign = bytesPerSample * channels;
  const fmtBody: number[] = [];
  const u16 = (n: number): void => { fmtBody.push(n & 0xff, (n >>> 8) & 0xff); };
  const u32 = (n: number): void => { fmtBody.push(...u32le(n)); };
  u16(extensible ? 0xfffe : tag);
  u16(channels); u32(rate); u32(rate * blockAlign); u16(blockAlign); u16(bits);
  if (extensible) {
    u16(22); u16(bits); u32(channels === 1 ? 0x4 : 0x3);
    u16(tag); // GUID's first two bytes carry the real format tag
    fmtBody.push(...new Array<number>(14).fill(0));
  }
  const chunk = (id: string, body: Uint8Array): Uint8Array =>
    concat([bytesOf(id), u32le(body.length), body, body.length & 1 ? Uint8Array.of(0) : new Uint8Array(0)]);
  const data = new Uint8Array(frames * blockAlign);
  for (let i = 0; i < data.length; i++) data[i] = (i * 37) & 0xff;
  const body = concat([
    bytesOf('WAVE'),
    chunk('fmt ', Uint8Array.from(fmtBody)),
    chunk('LIST', bytesOf('INFOISFT\x04\x00\x00\x00Loll')), // an unknown chunk to walk past
    chunk('data', data),
  ]);
  return concat([bytesOf('RIFF'), u32le(body.length), body]);
}

export const wavTarget: FuzzTarget = {
  name: 'wav',
  async seeds() {
    return [
      wavFile(0x0001, 1, 8, 64),    // 8-bit unsigned mono
      wavFile(0x0001, 2, 16, 64),   // 16-bit stereo
      wavFile(0x0001, 2, 24, 32),   // 24-bit
      wavFile(0x0003, 2, 32, 32),   // IEEE float
      wavFile(0x0003, 1, 64, 32),   // 64-bit float
      wavFile(0x0001, 2, 16, 32, true), // WAVE_FORMAT_EXTENSIBLE
    ];
  },
  // Contract: throws with a specific reason on anything it cannot read (a silent
  // mis-read would be a wall of full-scale noise), so a controlled throw is the
  // desired outcome. The findings are the runner's classes: MAX_CHANNELS is the
  // only declared cap, and the frame count is derived from a declared chunk size.
  async invoke(bytes) { parseWav(bytes); },
};

// ── video-probe: the MOV/MP4/MXF container probe ──────────────────────────────

function probeBox(type: string, ...body: Uint8Array[]): Uint8Array {
  const b = concat(body);
  return concat([u32be(8 + b.length), bytesOf(type), b]);
}

function probeMovSeed(code: string): Uint8Array {
  const z = (n: number): Uint8Array => new Uint8Array(n);
  const u16b = (n: number): Uint8Array => Uint8Array.of((n >>> 8) & 0xff, n & 0xff);
  const entry = probeBox(code, z(6), u16b(1), z(16), u16b(64), u16b(48), u32be(0x480000), u32be(0x480000), z(4), u16b(1), z(32), u16b(24), u16b(0xffff));
  const stbl = probeBox('stbl', probeBox('stsd', z(4), u32be(1), entry), probeBox('stts', z(4), u32be(1), u32be(25), u32be(1000)));
  const trak = probeBox('trak', probeBox('mdia', probeBox('mdhd', z(8), u32be(25000), u32be(50000), z(4)), probeBox('hdlr', z(4), bytesOf('vide'), z(12)), probeBox('minf', stbl)));
  return concat([probeBox('ftyp', bytesOf('qt  '), u32be(0), bytesOf('qt  ')), probeBox('mdat', z(8)), probeBox('moov', probeBox('mvhd', z(8), u32be(1000), u32be(2000), z(80)), trak)]);
}

function probeMxfSeed(): Uint8Array {
  const ul = (...r: number[]): Uint8Array => Uint8Array.from([0x06, 0x0e, 0x2b, 0x34, ...r]);
  const ber = (n: number): Uint8Array => Uint8Array.of(0x83, (n >> 16) & 255, (n >> 8) & 255, n & 255);
  const tag = (t: number, v: Uint8Array): Uint8Array => concat([Uint8Array.of(t >> 8, t & 255, v.length >> 8, v.length & 255), v]);
  const desc = concat([ul(0x02, 0x53, 0x01, 0x01, 0x0d, 0x01, 0x01, 0x01, 0x01, 0x01, 0x28, 0x00), ber(60),
    tag(0x3203, u32be(1920)), tag(0x3202, u32be(1080)), tag(0x3001, concat([u32be(25), u32be(1)])),
    tag(0x3201, ul(0x04, 0x01, 0x01, 0x0a, 0x04, 0x01, 0x02, 0x02, 0x71, 0x26, 0, 0))]);
  const pack = concat([Uint8Array.of(0, 1, 0, 3), u32be(1), new Uint8Array(24), u32be(0), u32be(desc.length), new Uint8Array(24),
    ul(0x04, 0x01, 0x01, 0x09, 0x0d, 0x01, 0x02, 0x01, 0x01, 0x01, 0, 0), u32be(0), u32be(16)]);
  return concat([ul(0x02, 0x05, 0x01, 0x01, 0x0d, 0x01, 0x02, 0x01, 0x01, 0x02, 0x04, 0x00), ber(pack.length), pack, desc]);
}

export const videoProbeTarget: FuzzTarget = {
  name: 'video-probe',
  async seeds() {
    return [probeMovSeed('apch'), probeMovSeed('avc1'), probeMovSeed('AVdh'), probeMxfSeed()];
  },
  // Contract: null for foreign bytes, a VideoProbeError for a recognised container
  // that cannot be read. Any other throw, a hang or a runaway allocation is a finding.
  async invoke(bytes) {
    try { await probeVideoContainer(bytesProbeSource(bytes)); } catch (e) { if (!(e instanceof VideoProbeError)) throw e; }
  },
};

// depthHint (shells/web/src/lib/image-sample.ts): the ingest path's bit-depth
// header sniff. Contract mirrors the house reader rule: never throws - hostile,
// truncated, or lying headers answer nulls - and every read is a bounded slice,
// so the runner's finding classes here are hangs and allocation blow-ups.
export const depthHintTarget: FuzzTarget = {
  name: 'depth-hint',
  async seeds() {
    const png16 = (() => {
      const ihdr = Uint8Array.of(0, 0, 0, 1, 0, 0, 0, 1, 16, 0, 0, 0, 0);
      return concat([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), pngChunk('IHDR', ihdr)]);
    })();
    const u16le = (n: number): Uint8Array => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff);
    const u16be = (n: number): Uint8Array => Uint8Array.of((n >>> 8) & 0xff, n & 0xff);
    // One inline-value IFD (LE) and one offset-value IFD (BE, count 3, values at 26).
    const tiffLe = concat([bytesOf('II'), u16le(42), u32le(8),
      u16le(1), u16le(258), u16le(3), u32le(1), u16le(16), u16le(0), u32le(0)]);
    const tiffBe = concat([bytesOf('MM'), u16be(42), u32be(8),
      u16be(1), u16be(258), u16be(3), u32be(3), u32be(26), u32be(0),
      u16be(16), u16be(16), u16be(16)]);
    const ftyp = (major: string, ...compat: string[]): Uint8Array => {
      const brands = concat([bytesOf(major), u32be(0), ...compat.map(bytesOf)]);
      return concat([u32be(8 + brands.length), bytesOf('ftyp'), brands, new Uint8Array(8)]);
    };
    return [tinyPng(), png16, tiffLe, tiffBe, tinyJpeg(), tinyWebp(), ftyp('heic'), ftyp('mif1', 'miaf', 'avif')];
  },
  async invoke(bytes) { await depthHint(bytes); },
};

// The two glTF containers 3D Studio reads (shells/web/src/lib/gltf-container.ts):
// the .glb inspector and the rewrite of a self-contained .gltf into a .glb. Contract:
// a plain Error for anything it will not read. The classes to catch are a stack
// overflow on a deeply nested manifest and an allocation sized by a number in the file.
export const gltfContainerTarget: FuzzTarget = {
  name: 'gltf-container',
  async seeds() {
    const png = tinyPng();
    const picture = `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
    return [
      triangleGltf(),
      triangleGlb(),
      triangleGltf({ images: [{ uri: picture }], accessors: [{ componentType: 5126, count: 3, type: 'VEC3' }] }),
      jsonBytes(triangleManifest({ uri: 'scene.bin', byteLength: 44 })),
      glbOf(triangleManifest({ uri: 'scene.bin', byteLength: 44 }), null),
    ];
  },
  async invoke(bytes) { inspectedGlb(bytes); },
};

// The .cube/.3dl LUT readers (engine/src/grade.ts) - the parsers that read a
// user-picked LUT file, the most untrusted bytes the grading path touches.
// They used to live only in community/darkroom/hooks.js and had to be lifted
// out of the hook source with new Function; plans/130 promoted them into an
// engine module, so this target imports them directly like psdTarget below.
// The tool still carries its own copy (tools never import the engine) and
// tests/grade-drift.test.ts pins that copy to this one, so fuzzing here covers
// both. Declared bounds are CUBE_MAX_N / TDL_MAX_N; a controlled "Not a … LUT"
// / "too large" throw is the desired outcome, and the runner's finding classes
// are hangs and allocation blow-ups.
export const lutParseTarget: FuzzTarget = {
  name: 'lut-parse',
  async seeds() {
    const cube3d = [
      'TITLE "Seed"', 'LUT_3D_SIZE 2', 'DOMAIN_MIN 0.0 0.0 0.0', 'DOMAIN_MAX 1.0 1.0 1.0',
      '0 0 0', '1 0 0', '0 1 0', '1 1 0', '0 0 1', '1 0 1', '0 1 1', '1 1 1',
    ].join('\n');
    const cube1d = 'LUT_1D_SIZE 3\n0 0 0\n0.5 0.5 0.5\n1 1 1\n';
    const tdl = ['0 512 1023', ...Array.from({ length: 27 }, (_, i) => `${(i * 37) % 1024} ${(i * 91) % 1024} ${(i * 53) % 1024}`)].join('\n');
    return [cube3d, cube1d, tdl].map((s) => new TextEncoder().encode(s));
  },
  async invoke(bytes) {
    const text = new TextDecoder('utf-8').decode(bytes);
    try { parseCubeLut(text); } catch { /* controlled reject - parseLutText falls through to .3dl */ }
    parse3dlLut(text);
  },
};

// PSD reader (engine/src/psd.ts): layered-bitmap import. Controlled outcomes
// are the typed PsdUnsupportedError refusals; per-layer damage must degrade to
// warnings. Seeds come from the engine's OWN writer (psd-write.ts) - the
// "seed corpus from our writers" obligation - plus hand-tweaked variants.
// Declared bounds: MAX_DIM 30k/300k, MAX_LAYERS 1024, 256 MiB decode budget
// (fuzz invokes with a tight budget so a lying header can't slow the run).
export const psdTarget: FuzzTarget = {
  name: 'psd',
  async seeds() {
    const px = (w: number, h: number, seed: number): Uint8Array => {
      const out = new Uint8Array(w * h * 4);
      for (let i = 0; i < out.length; i++) out[i] = (i * seed + 7) & 0xff;
      return out;
    };
    const flat = writePsd({
      width: 12, height: 9,
      layers: [{ name: 'seed', x: 0, y: 0, width: 12, height: 9, pixels: px(12, 9, 3) }],
    });
    const multi = writePsd({
      width: 20, height: 16,
      layers: [
        { name: 'bottom ünïcode', x: -3, y: 2, width: 10, height: 8, pixels: px(10, 8, 5), blend: 'multiply', opacity: 0.4 },
        { name: 'top', x: 4, y: -1, width: 8, height: 8, pixels: px(8, 8, 11), visible: false },
      ],
    });
    // Type, shape and path layers, so the descriptor and EngineData readers
    // (psd-descriptor.ts, psd-layer-semantics.ts) are reached from real files.
    const { typeLayer, origination, solidColor, strokeSettings, vectorMask } = await import('../helpers/psd-fixtures.ts');
    const semantic = writePsd({
      width: 40, height: 30,
      layers: [
        { name: 'Title', x: 2, y: 3, width: 20, height: 6, pixels: px(20, 6, 7),
          extraBlocks: [['TySh', typeLayer({ text: 'Fuzz me', font: 'Helvetica-Bold', size: 18, justification: 2, bounds: { left: 0, top: 0, right: 30, bottom: 12 }, glyphBounds: { left: 0, top: 0, right: 10, bottom: 4 } })]] },
        { name: 'Box', x: 5, y: 5, width: 10, height: 10, pixels: px(10, 10, 13),
          extraBlocks: [['SoCo', solidColor('#30ba78')], ['vogk', origination(2, { left: 5, top: 5, right: 15, bottom: 15 }, 3)], ['vstk', strokeSettings({ fill: true, stroke: true, width: 2, color: '#000000' })]] },
        { name: 'Path', x: 0, y: 0, width: 4, height: 4, pixels: px(4, 4, 17),
          extraBlocks: [['SoCo', solidColor('#ff0000')], ['vmsk', vectorMask(40, 30, [[{ at: [1, 1] }, { at: [30, 2], in: [25, 0], out: [35, 4] }, { at: [10, 25] }]])]] },
      ],
    });
    // Adjustment layers with and without a raster mask (psd-adjustments.ts and
    // psd.ts's adjustment-mask read, plans/289 M3).
    const { adjustmentBlocks } = await import('../helpers/psd-fixtures.ts');
    const blocks = adjustmentBlocks();
    const adjust = writePsd({
      width: 16, height: 12,
      layers: [
        { name: 'Photo', x: 0, y: 0, width: 16, height: 12, pixels: px(16, 12, 19) },
        { name: 'Levels', x: 0, y: 0, width: 0, height: 0, pixels: new Uint8Array(0), extraBlocks: [['levl', blocks.levl]] },
        { name: 'Curves', x: 0, y: 0, width: 0, height: 0, pixels: new Uint8Array(0), extraBlocks: [['curv', blocks.curv]],
          mask: { x: 2, y: 2, width: 8, height: 6, defaultColor: 255, pixels: px(8, 6, 23).filter((_, i) => i % 4 === 0) } },
        { name: 'Contrast', x: 0, y: 0, width: 0, height: 0, pixels: new Uint8Array(0), extraBlocks: [['brit', blocks.brit], ['CgEd', blocks.CgEd]] },
      ],
    });
    return [flat, multi, semantic, adjust];
  },
  async invoke(bytes) {
    const inflate: InflateFn = (b, maxOut) => {
      const out = inflateSync(b, { maxOutputLength: maxOut });
      return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
    };
    try { readPsd(bytes, { inflate, maxDecodedBytes: 8 << 20 }); } catch (e) {
      if ((e as Error).name !== 'PsdUnsupportedError') throw e;
    }
  },
};

// Photoshop's descriptor and EngineData readers (engine/src/psd-descriptor.ts),
// fed directly so a mutation reaches their nesting, count and string limits
// without first having to survive a whole PSD file (plans/289 item 1).
export const psdDescriptorTarget: FuzzTarget = {
  name: 'psd-descriptor',
  async seeds() {
    const { typeLayer, origination, solidColor, strokeSettings } = await import('../helpers/psd-fixtures.ts');
    const type = typeLayer({ text: 'Seed (one)\rtwo', font: 'Inter-Bold', size: 30, secondSize: 12, bounds: { left: 0, top: 0, right: 90, bottom: 40 }, glyphBounds: { left: 0, top: 0, right: 30, bottom: 10 } });
    const { adjustmentBlocks } = await import('../helpers/psd-fixtures.ts');
    return [type, type.subarray(52), origination(2, { left: 1, top: 2, right: 30, bottom: 20 }, [1, 2, 3, 4]), solidColor('#123456'), strokeSettings({ fill: false, stroke: true, width: 3, color: '#abcdef' }),
      ...Object.values(adjustmentBlocks())];
  },
  async invoke(bytes) {
    const { readDescriptor, readVersionedDescriptor, parseEngineData } = await import('../../engine/src/psd-descriptor.ts');
    const { readLayerSemantics } = await import('../../engine/src/psd-layer-semantics.ts');
    readDescriptor(bytes);
    readVersionedDescriptor(bytes);
    if (bytes.length > 8) readDescriptor(bytes, 8);
    parseEngineData(bytes);
    for (const key of ['TySh', 'vogk', 'vmsk', 'SoCo', 'vstk', 'levl', 'curv', 'hue2', 'expA', 'blnc', 'blwh']) {
      readLayerSemantics(new Map([[key, bytes]]), { x: 0, y: 0, w: 50, h: 20 }, { w: 200, h: 100 });
    }
    readLayerSemantics(new Map([['brit', bytes], ['CgEd', bytes]]), { x: 0, y: 0, w: 0, h: 0 }, { w: 200, h: 100 });
  },
};

// XCF reader (engine/src/xcf.ts): the GIMP sibling. Same contract; seeds from
// tests/helpers/xcf-fixture.ts's builder (v001 RLE + v011 zlib + groups).
export const xcfTarget: FuzzTarget = {
  name: 'xcf',
  async seeds() {
    const px = (w: number, h: number, seed: number): Uint8Array => {
      const out = new Uint8Array(w * h * 4);
      for (let i = 0; i < out.length; i++) out[i] = (i * seed + 40) & 0xff;
      return out;
    };
    return [
      buildXcf({
        version: 1, width: 10, height: 8, compression: 1,
        layers: [
          { name: 'top', width: 6, height: 4, pixels: px(6, 4, 3), x: 2, y: 1, mode: 30, opacity255: 128 },
          { name: 'bottom', width: 10, height: 8, pixels: px(10, 8, 1) },
        ],
      }),
      buildXcf({
        version: 11, width: 70, height: 65, compression: 2,
        layers: [
          { name: 'g', width: 4, height: 4, pixels: px(4, 4, 2), isGroup: true, itemPath: [0] },
          { name: 'z', width: 70, height: 65, pixels: px(70, 65, 7), itemPath: [0, 0] },
        ],
      }),
    ];
  },
  async invoke(bytes) {
    const inflate: InflateFn = (b, maxOut) => {
      const out = inflateSync(b, { maxOutputLength: maxOut });
      return new Uint8Array(out.buffer, out.byteOffset, out.byteLength);
    };
    try { readXcf(bytes, { inflate, maxDecodedBytes: 8 << 20 }); } catch (e) {
      if ((e as Error).name !== 'XcfUnsupportedError') throw e;
    }
  },
};

// ── docx fixtures (mirroring tests/docx-read.test.ts, trimmed to keep each seed
//    small) - the reader plus the two serialisers it feeds ───────────────────

const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';

const DOCX_DOCUMENT = `${XML_DECL}<w:document xmlns:w="${NS_W}" xmlns:r="${NS_R}" xmlns:a="${NS_A}" xmlns:wp="${NS_WP}"><w:body>` +
  `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Chapter One</w:t></w:r></w:p>` +
  `<w:p><w:r><w:rPr><w:b/><w:i/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">Marked </w:t></w:r>` +
  `<w:r><w:footnoteReference w:id="2"/></w:r></w:p>` +
  `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Alpha</w:t></w:r></w:p>` +
  `<w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Nested</w:t></w:r></w:p>` +
  `<w:p><w:hyperlink r:id="rId4"><w:r><w:t>SUSE</w:t></w:r></w:hyperlink></w:p>` +
  `<w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="Picture 1" descr="alt"/>` +
  `<a:graphic><a:graphicData><a:blip r:embed="rId5"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>` +
  `<w:tbl><w:tr><w:trPr><w:tblHeader/></w:trPr>` +
  `<w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>Wide</w:t></w:r></w:p></w:tc></w:tr>` +
  `<w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/></w:tcPr><w:p><w:r><w:t>Tall</w:t></w:r></w:p></w:tc>` +
  `<w:tc><w:p><w:r><w:t>b</w:t></w:r></w:p></w:tc></w:tr>` +
  `<w:tr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc><w:tc><w:p><w:r><w:t>c</w:t></w:r></w:p></w:tc></w:tr>` +
  `</w:tbl></w:body></w:document>`;

const DOCX_STYLES = `${XML_DECL}<w:styles xmlns:w="${NS_W}">` +
  `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>` +
  `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style>` +
  `<w:style w:type="paragraph" w:styleId="MyHead"><w:name w:val="My Head"/><w:basedOn w:val="Heading1"/></w:style></w:styles>`;

const DOCX_NUMBERING = `${XML_DECL}<w:numbering xmlns:w="${NS_W}">` +
  `<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl>` +
  `<w:lvl w:ilvl="1"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum>` +
  `<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;

const DOCX_RELS = `${XML_DECL}<Relationships xmlns="${NS_PKG_REL}">` +
  `<Relationship Id="rId1" Type="${NS_R}/styles" Target="styles.xml"/>` +
  `<Relationship Id="rId4" Type="${NS_R}/hyperlink" Target="https://www.suse.com/" TargetMode="External"/>` +
  `<Relationship Id="rId5" Type="${NS_R}/image" Target="media/image1.png"/></Relationships>`;

const DOCX_FOOTNOTES = `${XML_DECL}<w:footnotes xmlns:w="${NS_W}">` +
  `<w:footnote w:type="separator" w:id="-1"><w:p/></w:footnote>` +
  `<w:footnote w:id="2"><w:p><w:r><w:t>The note body.</w:t></w:r></w:p></w:footnote></w:footnotes>`;

const DOCX_PARTS: DocxParts = {
  'word/document.xml': DOCX_DOCUMENT,
  'word/_rels/document.xml.rels': DOCX_RELS,
  'word/styles.xml': DOCX_STYLES,
  'word/numbering.xml': DOCX_NUMBERING,
  'word/footnotes.xml': DOCX_FOOTNOTES,
  'word/media/image1.png': Uint8Array.of(0x89, 0x50, 0x4e, 0x47),
};
const DOCX_SLOTS = ['word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'word/_rels/document.xml.rels'] as const;

export const docxReadTarget: FuzzTarget = {
  name: 'docx-read',
  async seeds() {
    const enc = new TextEncoder();
    return [DOCX_DOCUMENT, DOCX_STYLES, DOCX_NUMBERING, DOCX_RELS, DOCX_FOOTNOTES].map((s) => enc.encode(s));
  },
  // Contract: readDocx never throws on content (only a vbaProject.bin part is
  // refused, which mutation cannot introduce), and both serialisers are total -
  // so the only findings are hang/alloc/stack.
  async invoke(bytes) {
    for (const slot of DOCX_SLOTS) {
      const res = readDocx({ ...DOCX_PARTS, [slot]: bytes }, parseXml);
      mdFromBlocks(res.blocks);
      htmlFromBlocks(res.blocks);
    }
    isDocx({ 'word/document.xml': bytes });
  },
};

// The raw-SVG readers share the same hostile source text but exercise separate
// parsers: presentation colours, layer/tag reconstruction, native-PPTX lowering,
// and path-number normalisation. Each entry point owns an explicit input and/or
// cardinality budget; valid seeds cover attributes, CSS, transforms, primitives,
// nested layers, compact arc flags, and text lowering.
export const svgReadersTarget: FuzzTarget = {
  name: 'svg-readers',
  async seeds() {
    return [
      bytesOf('<svg viewBox="0 0 100 100"><style>.ink{stroke:#123456}</style><g id="back" transform="translate(2 3)"><rect width="40" height="20" fill="#30ba78"/></g><g id="front"><path class="ink" d="M0 0A5 5 0 0110 0L20 20Z" fill="none"/></g></svg>'),
      bytesOf('<svg viewBox="0 0 20 20"><text x="2" y="10" font-size="8" fill="navy">Seed</text><polygon points="0,0 20,0 10,20" fill="rgb(255,0,0)"/></svg>'),
      bytesOf('M0 0A5 5 0 0110 0L20 20Z'),
    ];
  },
  async invoke(bytes) {
    const text = new TextDecoder('utf-8').decode(bytes);
    extractSvgColors(text);
    enumerateSvgLayers(text);
    svgRootViewBox(text);
    svgToCustGeomPaths(text, 1_000_000, 1_000_000);
    svgToNativePptx(text, 1_000_000, 1_000_000);
    parseSvgPath(text);
    parseSvgPathArgs(text);
  },
};

export const keyframesTarget: FuzzTarget = {
  name: 'keyframes',
  async seeds() {
    return [
      bytesOf('t0_x0_y0_s1_eli*t500_x10_y-4_o0.5_eb(0.32)(0)(0.67)(1)*t1000_x20_y0_s2'),
      bytesOf('t0_z0_p1200_f0_a0*t3600000_z-12000_p50_f3000_a1_eh'),
    ];
  },
  async invoke(bytes) {
    const track = parseKf(new TextDecoder('utf-8').decode(bytes));
    const wire = serialiseKf(track);
    const reparsed = parseKf(wire);
    evaluateKf(reparsed, 1234.5);
    kfChannelsUsed(reparsed);
  },
};

export const presentInteractTarget: FuzzTarget = {
  name: 'present-interact',
  async seeds() {
    return [
      bytesOf('hl=ring;keys=scroll;mode=pan;len=3200;stops=0,640,%23pricing,100%25;auto=open;rep=loop'),
      bytesOf('hl=zoom;walk=1;hand=1;auto=focus;sec=600;pause=2;ease=eb(0.2)(0)(0.8)(1)'),
      bytesOf('mode=places;start=%23intro;stops=%23intro,%23pricing;from=%23intro;to=%23pricing;rep=alternate'),
      bytesOf('start=1e9;len=-20;sec=0;pause=1e9;ms=1e9'),
      bytesOf('#pricing'), bytesOf('100%'), bytesOf('1e999'),
      bytesOf(`#${'x'.repeat(256)}`),
      bytesOf('hl=ring;hl=none'), bytesOf('__proto__=polluted'),
      bytesOf('hl=%E0%A4%A'), bytesOf(`stops=${Array(33).fill('0').join(',')}`),
      new TextEncoder().encode(`hlc=${'é'.repeat(513)}`),
    ];
  },
  async invoke(bytes) {
    const text = new TextDecoder('utf-8').decode(bytes);
    const context = { scrollMax: 10_000, boxHeight: 600 };
    const depth = parsePresentInteractDepth(text);
    if (depth !== null) resolvePresentInteractDepth(depth, context);
    parsePresentInteractDepth(Number(text));
    const options = parsePresentInteractOpts(text);
    if (!options) return;
    const canonical = parsePresentInteractOpts(serialisePresentInteractOpts(options));
    if (!canonical) throw new Error('Presentation options did not round trip');
    resolvePresentInteractStops(canonical.stops, context);
    samplePresentInteractAuto(canonical, 1234.5, context);
    samplePresentInteractAuto(canonical, 1234.5, context, { reducedMotion: true });
  },
};

export const midiTarget: FuzzTarget = {
  name: 'midi',
  async seeds() {
    // Type-0, one track, one quarter-note C4 and end-of-track.
    return [Uint8Array.of(
      0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96,
      0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 12,
      0, 0x90, 60, 100, 96, 0x80, 60, 0, 0, 0xff, 0x2f, 0,
    )];
  },
  async invoke(bytes) {
    const parsed = parseMidi(bytes);
    midiToSong(parsed);
  },
};

export const smfTarget: FuzzTarget = {
  name: 'smf',
  async seeds() {
    const dir = new URL('../fixtures/smf/', import.meta.url);
    return readdirSync(dir).filter((f) => f.endsWith('.mid')).map((f) => new Uint8Array(readFileSync(new URL(f, dir))));
  },
  async invoke(bytes) {
    let file: ReturnType<typeof readSmf>;
    try { file = readSmf(bytes, { maxBytes: 1 << 20, maxEvents: 100_000 }); } catch (e) {
      if (e instanceof SmfError) throw e;
      throw new Error(`readSmf threw a non-SmfError: ${String(e)}`);
    }
    const back = writeSmf(file);
    if (back.length !== bytes.length || back.some((b, i) => b !== bytes[i])) throw new Error('SMF read then write did not give the same bytes');
  },
};

export const zzfxmTarget: FuzzTarget = {
  name: 'zzfxm',
  async seeds() {
    return [bytesOf(JSON.stringify({
      instruments: [[0.2, 0, 220, 0, 0, 0.005]],
      patterns: [[[0, 0, 12, 0]]], sequence: [0], bpm: 120,
    }))];
  },
  async invoke(bytes) {
    const text = new TextDecoder('utf-8').decode(bytes);
    let song: unknown;
    try {
      song = JSON.parse(text);
    } catch {
      // Keep every mutation reaching the guarded mixer, not only mutations that
      // happen to remain valid JSON. Byte-derived values stay intentionally tiny.
      const note = ((bytes[0] ?? 12) % 48) + 1;
      song = {
        instruments: [[0.2, 0, 220 + (bytes[1] ?? 0), 0, 0, 0.001]],
        patterns: [[[0, 0, note]]], sequence: [0], bpm: 60 + ((bytes[2] ?? 60) % 180),
      };
    }
    renderZzfxm(song as ZzfxSong);
  },
};

export const radianceTarget: FuzzTarget = {
  name: 'radiance',
  async seeds() {
    const width = 16, height = 4;
    const data = new Float32Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      data[i * 4] = (i % width) / width;
      data[i * 4 + 1] = Math.floor(i / width) / height;
      data[i * 4 + 2] = 0.5;
      data[i * 4 + 3] = 1;
    }
    const frame = { width, height, data, space: 'srgb-linear' as const };
    return [packRadiance(frame, { rle: true }), packRadiance(frame, { rle: false })];
  },
  async invoke(bytes) {
    parseRadianceHeader(bytes);
    readRadiance(bytes);
  },
};

export const sealTarget: FuzzTarget = {
  name: 'seal',
  async seeds() {
    return [bytesOf('prefix<seal seal="1" ka="ec" da="sha256" d="example.com" b="F~S,s~f" s="QUJDRA=="/>suffix')];
  },
  async invoke(bytes) {
    for (const record of parseSealRecords(bytes)) {
      if (record.ranges) assembleSealMessage(bytes, record.ranges);
    }
  },
};

export const pngUnfilterTarget: FuzzTarget = {
  name: 'png-unfilter',
  async seeds() {
    // width=2, height=2, bpp=1 followed by two None-filtered rows.
    return [Uint8Array.of(2, 2, 1, 0, 10, 20, 0, 30, 40)];
  },
  async invoke(bytes) {
    const width = ((bytes[0] ?? 0) % 64) + 1;
    const height = ((bytes[1] ?? 0) % 64) + 1;
    const bpp = ((bytes[2] ?? 0) % 4) + 1;
    unfilterPng(bytes.subarray(3), width, height, bpp);
  },
};

export const watermarkAnalysisTarget: FuzzTarget = {
  name: 'watermark-analysis',
  async seeds() {
    const bytes = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 73 + 19) & 0xff;
    return [bytes];
  },
  async invoke(bytes) {
    const pixels = Math.floor(bytes.length / 4);
    const side = Math.max(1, Math.floor(Math.sqrt(pixels)));
    analyzeLsb(bytes, { width: side, height: side });
    decodeTrustmarkPayload(Array.from(bytes.subarray(0, 100), (value) => value & 1));
    const views = Array.from({ length: 4 }, (_unused, view) =>
      Array.from(
        bytes.subarray(view * CONTENTSEAL_MESSAGE_BITS, (view + 1) * CONTENTSEAL_MESSAGE_BITS),
        (value) => value & 1,
      ));
    contentSealConsensus(views);
  },
};

export const prepareTarget: FuzzTarget = {
  name: 'prepare',
  async seeds() { return [new TextEncoder().encode('password: secret\nemail: person@example.test'), new TextEncoder().encode('{"password":"secret","headers":[{"name":"Authorization","value":"Bearer secret"}]}'), storeZip([{ name: 'config.yaml', bytes: new TextEncoder().encode('password: secret') }])]; },
  async invoke(bytes) {
    const name = bytes[0] === 0x50 ? 'input.zip' : bytes[0] === 0x7b ? 'input.json' : 'input.yaml';
    const sources = [{ id: 'f', name, bytes }];
    const inspection = await inspectPreparation(sources);
    await applyPreparation(sources, inspection, inspection.groups.map(g => ({ groupId: g.id, replacement: '' })));
  },
};

// ── geom: the vector kernel behind host.geom ─────────────────────────────────
// Every entry takes a path-data string a tool hook hands over (or, for
// decodeAuthored, a token lifted from a share URL), so the whole surface is
// attacker-reachable text. The API never throws: bad input comes back as a
// {ok:false, code} result and the kernel's GeomLimitError becomes code 'limit'.
// The harness still catches a crash, an allocation failure or a hang, which is
// what this target is for - the superlinear passes (boolean, offset, stroke)
// must stay bounded by MAX_CHARS / MAX_COMMANDS / MAX_CURVES on garbage.
export const geomTarget: FuzzTarget = {
  name: 'geom',
  async seeds() {
    return [
      bytesOf('M0 0 L100 0 L100 100 L0 100 Z'),
      bytesOf('M0 0 C10 0 20 10 20 20 S30 40 40 40'),
      bytesOf('M10 10 h20 v20 H0 V0 Z'),
      bytesOf('M0 0A5 5 0 0110 0L20 20Z'),
      bytesOf('M0 0 L50 100 L100 0 Z M20 20 L80 20 L50 80 Z'),
      bytesOf('M0 0 Q50 100 100 0 T200 0 Z'),
    ];
  },
  async invoke(bytes) {
    const d = new TextDecoder('utf-8').decode(bytes);
    const g = makeGeomApi();
    g.parse(d);
    g.bounds(d);
    g.area(d);
    g.winding(d, 1, 1);
    g.nearest(d, 1, 1);
    g.simplify(d);
    g.selfUnion(d);
    g.union([d, 'M0 0 L10 0 L10 10 Z']);
    g.difference([d, 'M2 2 L8 2 L8 8 Z']);
    g.offset(d, 3);
    g.stroke(d, 2);
    g.decodeAuthored(d);
  },
};

export const emojiPackTarget: FuzzTarget = {
  name: 'emoji-pack',
  async seeds() {
    return [new TextEncoder().encode(JSON.stringify(emojiSeed))];
  },
  async invoke(bytes) {
    // Match the transport digest so mutations reach JSON/schema/semantic checks.
    // Digest mismatch is exercised independently by the direct contract tests.
    await readEmojiPack(bytes, { id: emojiSeed.id, pin: { version: emojiSeed.version }, checksum: `sha256:${await sha256Hex(bytes)}` });
  },
};

export const emojiSvgTarget: FuzzTarget = {
  name: 'emoji-svg',
  async seeds() {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><circle cx="18" cy="18" r="18" fill="#fc4"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><defs><radialGradient id="a"><stop offset="1" style="stop-color:#fff"/></radialGradient></defs><path fill="url(#a)" d="M0 0C1 2 3 4 5 6Z"/></svg>',
    ].map(source => new TextEncoder().encode(source));
  },
  async invoke(bytes) {
    const manifest = structuredClone(emojiSeed);
    manifest.glyphs[0]!.asset.checksum = `sha256:${await sha256Hex(bytes)}`;
    const encoded = new TextEncoder().encode(JSON.stringify(manifest));
    const loaded = await readEmojiPack(encoded, { id: manifest.id, pin: { version: manifest.version }, checksum: `sha256:${await sha256Hex(encoded)}` });
    if (!loaded.ok) throw new Error(loaded.issue.message);
    const result = await prepareEmojiSvg(loaded.pack, { kind: 'unicode', key: '1f600' }, bytes, parseXml);
    if (result.ok) emojiSvgMarkup(result.svg);
  },
};

export const emojiTextTarget: FuzzTarget = {
  name: 'emoji-text',
  async seeds() { return ['A 😀 👩🏽‍💻 🇬🇧 © ♥︎ ♥️ 1️⃣', 'क्\u200dष\r\na\u0301', '😀\u200d😀'].map(text => new TextEncoder().encode(text)); },
  async invoke(bytes) {
    const text = new TextDecoder().decode(bytes);
    emojiGraphemes(text); segmentEmojiText(text);
  },
};

export const lottieTarget: FuzzTarget = {
  name: 'lottie',
  async seeds() {
    const { movingLottie, lottiePackage } = await import('../helpers/lottie-fixtures.ts');
    return [new TextEncoder().encode(JSON.stringify(movingLottie())), lottiePackage('1'), lottiePackage('2')];
  },
  async invoke(bytes) {
    const { readLottie } = await import('../../engine/src/dotlottie.ts');
    readLottie(bytes);
  },
};

export const lottieEditsTarget: FuzzTarget = {
  name: 'lottie-edits',
  async seeds() {
    const { movingLottie } = await import('../helpers/lottie-fixtures.ts');
    const { appendLottieEdit } = await import('../../engine/src/lottie-edit.ts');
    const source = movingLottie(), target = { asset: '', index: 0 };
    const first = await appendLottieEdit(source, '', { target, kind: 'layer', patch: { nm: 'Edited' } });
    const second = await appendLottieEdit(source, first, { target, kind: 'key', track: 'p', frame: 30, value: [32, 32, 0] });
    return [first, second].map(text => new TextEncoder().encode(text));
  },
  async invoke(bytes) {
    const { movingLottie } = await import('../helpers/lottie-fixtures.ts');
    const { applyLottieEdits } = await import('../../engine/src/lottie-edit.ts');
    await applyLottieEdits(movingLottie(), new TextDecoder().decode(bytes));
  },
};

export const jxlTarget: FuzzTarget = {
  name: 'jxl',
  async seeds() {
    const { readFile } = await import('node:fs/promises');
    return Promise.all(['gray', 'p3', 'animation', 'auxiliary', 'pq-gradient'].map(name => readFile(new URL(`../fixtures/jxl/${name}.jxl`, import.meta.url))));
  },
  async invoke(bytes) {
    const { jxlXmp } = await import('../../engine/src/jxl-container.ts');
    jxlXmp(bytes);
    const { runJxl } = await import('../../packages/node-shell/src/jxl.ts');
    await runJxl({ operation: 'decode', bytes });
  },
};

export const deepImageTarget: FuzzTarget = {
  name: 'deep-image',
  async seeds() {
    const {packPng}=await import('../../engine/src/png.ts');
    const {packExr}=await import('../../engine/src/exr.ts');
    const {packTiff}=await import('../../engine/src/tiff.ts');
    const frame={width:2,height:1,space:'srgb-linear' as const,data:Float32Array.of(.1,.2,4,1,2,3,4,.5)};
    return [packPng(Uint16Array.of(100,101,65535,65535),{width:1,height:1,depth:16}),packExr(frame,{compression:'zip'}),packTiff(Float32Array.of(4,2,-.1),{width:1,height:1,depth:'float32'})];
  },
  async invoke(bytes) {
    const {readDeepPng}=await import('../../engine/src/deep-png.ts');
    const {readDeepExr}=await import('../../engine/src/deep-exr.ts');
    const {readDeepTiff}=await import('../../engine/src/deep-tiff.ts');
    const frame=readDeepPng(bytes)??readDeepExr(bytes)??readDeepTiff(bytes);
    if(frame)(await import('../../engine/src/deep-image.ts')).validateDeepFrame(frame);
  },
};
export const emojiBundleTarget: FuzzTarget = {
  name: 'emoji-bundle',
  async seeds() {
    const {fixture}=await import('../helpers/emoji-fixtures.ts'); const f=await fixture();
    return [new TextEncoder().encode(JSON.stringify({schemaVersion:1,kind:'emoji-pack-bundle',manifest:new TextDecoder().decode(f.bytes),artwork:{'1f600.svg':new TextDecoder().decode(f.artwork)}}))];
  },
  async invoke(bytes) {await (await import('../../engine/src/emoji-bundle.ts')).admitEmojiBundle(bytes,parseXml);},
};

export const textSourceTarget: FuzzTarget = {
  name: 'text-source',
  async seeds() { return ['Office e\u0301\r\nالعربية 123 क्ष ไทย', '👨‍👩‍👧‍👦\u00a0A\u2028B\u00adC'].map(value => new TextEncoder().encode(value)); },
  async invoke(bytes) {
    const { createTextStory, parseTextDocument } = await import('../../engine/src/text-story-document.ts');
    const { replaceStoryRange } = await import('../../engine/src/text-edits.ts');
    const { textBoundaries } = await import('../../engine/src/text-source.ts');
    const story = createTextStory('story', new TextDecoder().decode(bytes), i => `p${i}`);
    const boundaries = [...textBoundaries(story.source)], middle = boundaries[Math.floor(boundaries.length / 2)]!;
    const next = replaceStoryRange(story, { start: middle, end: middle }, { source: 'e\u0301' }, { paragraphId: () => 'added' }).story;
    parseTextDocument({ version: 1, stories: [next], styles: [], fonts: [] });
  },
};
export const textDocumentTarget: FuzzTarget = {
  name: 'text-document',
  async seeds() {
    const { createTextStory } = await import('../../engine/src/text-story-document.ts');
    return [new TextEncoder().encode(JSON.stringify({ version: 1, stories: [createTextStory('story', 'First\r\nSecond', i => `p${i}`)], styles: [{ id: 'body', kind: 'paragraph', name: 'Body', paragraph: { character: { size: 24 } } }], fonts: [] }))];
  },
  async invoke(bytes) {
    const { parseTextDocument } = await import('../../engine/src/text-story-document.ts');
    const { importTextFragment } = await import('../../engine/src/text-fragment.ts');
    const document = parseTextDocument(new TextDecoder().decode(bytes)); let id = 0;
    if (document.stories.length === 1) importTextFragment({ version: 1, stories: [], styles: [], fonts: [] }, document, () => `copy-${id++}`);
  },
};
export const textFrameTarget: FuzzTarget = {
  name: 'text-frame',
  async seeds() {
    return [undefined, { d: 'M0 0C10 20 40 20 60 0', start: 0, end: 60, baseline: 0, reverse: false, flip: false, fit: false, guide: false }].map(path => new TextEncoder().encode(JSON.stringify({ id: 'frame', storyId: 'story', width: 300, height: 200, mode: path ? 'path' : 'fixed', inset: { top: 0, right: 0, bottom: 0, left: 0 }, columns: { count: 2, gutter: 8, balance: true }, verticalAlign: 'top', ...(path ? { path } : {}) })));
  },
  async invoke(bytes) {
    const { parseTextFrame } = await import('../../engine/src/text-frame.ts');
    const frame = parseTextFrame(JSON.parse(new TextDecoder().decode(bytes)));
    if (frame.path) (await import('../../engine/src/emoji-text-path.ts')).emojiTextPath(frame.path.d);
  },
};
export const vectorPaintTarget: FuzzTarget = {
  name: 'vector-paint',
  async seeds() {
    return ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs><linearGradient id="g"><stop offset="0" stop-color="#f80"/><stop offset="1" stop-color="#08f"/></linearGradient><clipPath id="c"><circle cx="10" cy="10" r="9"/></clipPath></defs><g clip-path="url(#c)" opacity=".6"><rect width="20" height="20" fill="url(#g)"/></g></svg>', JSON.stringify({ version: 1, width: 20, height: 20, root: { tag: 'g', attributes: {}, children: [{ tag: 'path', attributes: { fill: '#f80' }, contours: [0] }] } })].map(value => new TextEncoder().encode(value));
  },
  async invoke(bytes) {
    const source = new TextDecoder().decode(bytes);
    const { parseVectorPaint, renderVectorPaint } = await import('../../engine/src/vector-paint.ts');
    if (source.trimStart().startsWith('{')) { parseVectorPaint(JSON.parse(source), 1); return; }
    const { importVectorPaint } = await import('../../engine/src/vector-paint-import.ts');
    const { path, paint } = importVectorPaint(source, parseXml);
    renderVectorPaint(path, paint, 20, 20, 'fuzz');
  },
};

/** A chart the way the chart tool writes one, and a drawing with every part the reading leaves out. */
const SVG_ITEMS_SEEDS = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><title>bar chart</title><desc>Source: seed.</desc><defs><style>#c text { font-family: x; }</style></defs>'
  + '<rect width="400" height="200" fill="none"/><g id="plot"><g class="value-axis"><line x1="100" y1="20" x2="100" y2="170" stroke="#999" opacity="0.3" stroke-dasharray="4 2"/></g>'
  + '<path transform="translate(20,52)" d="M0 0h40v10h-40z" fill="rgb(20, 20, 20)" opacity="0.8"/>'
  + '<rect x="100" y="40" width="220" height="30" rx="4" fill="#1f4e79" data-recolor="A"/><text x="200" y="195" font-size="12" text-anchor="middle">Revenue</text>'
  + '<g transform="rotate(45 360 40) skewX(10)"><circle cx="360" cy="40" r="10" fill="currentColor"/><polygon points="1,2 3,4 5,1"/></g></g></svg>',
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="urn:x" viewBox="0 0 20 20"><defs><linearGradient id="g"/><path id="m" d="M0 0h2v2z"/></defs><metadata><x:y/></metadata>'
  + '<use href="#m" x="3"/><g id="loop"><use href="#loop"/></g><rect width="5" height="5" fill="url(#g)" clip-path="url(#g)"/><image href="x"/><text x="1 2">a<tspan dy="2">b</tspan></text>'
  + '<svg x="5" y="5" width="10" height="10" viewBox="0 0 1 1"><ellipse cx=".5" cy=".5" rx=".5" ry=".25" style="fill:#f00;stroke:#000;stroke-width:.1"/></svg></svg>',
  // A class sheet the way Illustrator exports one, with a child combinator, an important
  // rule, percentage geometry and a non-scaling stroke.
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><defs><style>/* x */.cls-1{fill:#30ba78}.cls-2{fill:none;stroke:#0c322c;stroke-width:2px}'
  + 'g.a > .cls-1{fill:#111 !important}@font-face{font-family:x}</style></defs><g class="a"><rect class="cls-1" x="10%" width="50%" height="20"/></g>'
  + '<path class="cls-2" d="M0 40L100 40" vector-effect="non-scaling-stroke"/><circle class="cls-1" cx="90" cy="10" r="5%"/></svg>',
];

export const svgItemsTarget: FuzzTarget = {
  name: 'svg-items',
  async seeds() {
    return SVG_ITEMS_SEEDS.map((value) => new TextEncoder().encode(value));
  },
  // Contract: never throws on hostile markup; a refusal is items [] with its reason.
  async invoke(bytes) {
    const { cropVectorItems, svgItemsOf, vectorItemsToRows, vectorItemsSvg } = await import('../../engine/src/svg-items.ts');
    const items = svgItemsOf(new TextDecoder().decode(bytes), parseXml);
    vectorItemsSvg(items);
    cropVectorItems(items, { l: 0.1, t: -0.2, r: 0.3 });
    vectorItemsToRows(items, { x: 0, y: 0, w: 200, h: 100, rot: 30, flipH: true }, { idPrefix: 'f', group: 'vector:f', fit: 'contain' });
  },
};

export const motionCuesTarget: FuzzTarget = {
  name: 'motion-cues',
  async seeds() {
    return [
      bytesOf(JSON.stringify({ version: 1, cues: [{ id: 'hit', at: 1 }], bindings: [{ layerId: 'title', cueId: 'hit', target: 'start' }] })),
      bytesOf(JSON.stringify({ version: 1, tempo: { bpm: 120, offset: 0, beatsPerBar: 4 }, cues: [{ id: 'hit', beat: 2 }, { id: 'end', after: 'hit', offset: 1 }], bindings: [{ layerId: 'title', cueId: 'end', target: 'keyframe', keyIndex: 1 }] })),
      bytesOf(JSON.stringify({ version: 1, cues: Array.from({ length: 256 }, (_, i) => i ? { id: `c${i}`, after: `c${i - 1}` } : { id: 'c0', at: 0 }), bindings: [] })),
    ];
  },
  async invoke(bytes) {
    compileMotionCues([{ id: 'title', start: 0, dur: 5, kf: 't0_x0*t1000_x10' }], new TextDecoder().decode(bytes));
  },
};

export const motionParamsTarget: FuzzTarget = {
  name: 'motion-params',
  async seeds() {
    return ['sampletimes=0,0.5,3.99', 'motionblur=8,180&seqrange=1,3', 'motionblur=16,360&sampletimes=0,1,2'].map(bytesOf);
  },
  async invoke(bytes) {
    const params = new URLSearchParams(new TextDecoder().decode(bytes));
    parseMotionParams(params);
    const times = parseSampleTimes(params.get('sampletimes'));
    if (times) sequenceSampleTimes(4000, 1, times);
  },
};

export const mcpNegotiationTarget: FuzzTarget = {
  name: 'mcp-negotiation',
  async seeds() {
    const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} };
    return [
      { request: { jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: meta } }, headers: { 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'server/discover' } },
      { request: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { _meta: meta, name: 'lolly_render' } }, headers: { 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'tools/call', 'mcp-name': '=?base64?bG9sbHlfcmVuZGVy?=' } },
      { request: { jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-11-25' } }, headers: { origin: 'https://lolly.tools' } },
    ].map(value => bytesOf(JSON.stringify(value)));
  },
  async invoke(bytes) {
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (!validRequest(value?.request)) return;
    const headers = value.headers ?? {};
    validateNegotiation(value.request, typeof headers['mcp-protocol-version'] === 'string' ? headers['mcp-protocol-version'] : undefined);
    validateHttpHeaders(value.request, headers);
    allowedOrigin(headers.origin, 'https://lolly.tools');
  },
};

export const adobeXmlTarget: FuzzTarget = {
  name: 'adobe-xml',
  async seeds() {
    const { readFile } = await import('node:fs/promises');
    return [new Uint8Array(await readFile(new URL('../fixtures/adobe/preset.xmp', import.meta.url))), new Uint8Array(await readFile(new URL('../fixtures/adobe/premiere.xml', import.meta.url)))];
  },
  async invoke(bytes) {
    const source = new TextDecoder().decode(bytes);
    const { readCameraRawPreset } = await import('../../engine/src/camera-raw-preset.ts');
    const { readPremiereXml } = await import('../../engine/src/premiere-xml.ts');
    if (source.includes('xmeml')) readPremiereXml(source, parseXml);
    else readCameraRawPreset(source, parseXml);
  },
};
export const timelineEdlTarget: FuzzTarget = {
  name: 'timeline-edl',
  async seeds() {
    const { readFile } = await import('node:fs/promises');
    return [new Uint8Array(await readFile(new URL('../fixtures/timeline/df-2997.edl', import.meta.url))), new Uint8Array(await readFile(new URL('../fixtures/timeline/df-5994.edl', import.meta.url)))];
  },
  async invoke(bytes) {
    const { readEdl } = await import('../../engine/src/timeline-edl.ts');
    const source = new TextDecoder().decode(bytes);
    readEdl(source);
  },
};
export const timelineOtioTarget: FuzzTarget = {
  name: 'timeline-otio',
  async seeds() {
    const { readFile } = await import('node:fs/promises');
    return [new Uint8Array(await readFile(new URL('../fixtures/timeline/mixed-rate.otio', import.meta.url)))];
  },
  async invoke(bytes) {
    const { readOtio } = await import('../../engine/src/timeline-otio.ts');
    readOtio(new TextDecoder().decode(bytes));
  },
};
export const timelineFcpxmlTarget: FuzzTarget = {
  name: 'timeline-fcpxml',
  async seeds() {
    const { readFile } = await import('node:fs/promises');
    return [new Uint8Array(await readFile(new URL('../fixtures/timeline/df-2997.fcpxml', import.meta.url)))];
  },
  async invoke(bytes) {
    const { readFcpxml } = await import('../../engine/src/timeline-fcpxml.ts');
    readFcpxml(new TextDecoder().decode(bytes), parseXml);
  },
};
export const adobePsdTarget: FuzzTarget = {
  name: 'adobe-psd',
  async seeds() {
    const pixel = new Uint8Array([255, 0, 0, 255]);
    const normal = writePsd({ width: 1, height: 1, layers: [{ name: 'Bounded source', x: 0, y: 0, width: 1, height: 1, pixels: pixel }] });
    const hdr = new Uint8Array(52), v = new DataView(hdr.buffer); hdr.set([56, 66, 80, 83]); v.setUint16(4, 1); v.setUint16(12, 3); v.setUint32(14, 1); v.setUint32(18, 1); v.setUint16(22, 32); v.setUint16(24, 3); v.setFloat32(40, 0.5); v.setFloat32(44, 0.1); v.setFloat32(48, 2);
    return [normal, hdr];
  },
  async invoke(bytes) {
    const { loadPsdKernel } = await import('../../packages/node-shell/src/adobe-psd-node.ts');
    const kernel = await loadPsdKernel(); kernel.read(bytes, { maxDecodedBytes: 8 * 1024 * 1024 });
    kernel.roundTrip(bytes);
  },
};
export const xlsxNumfmtTarget: FuzzTarget = {
  name: 'xlsx-numfmt',
  async seeds() {
    const { storeZip } = await import('../../engine/src/zip.ts');
    const enc = (t: string) => new TextEncoder().encode(t);
    // Stored (not deflated) parts, so a mutation reaches the XML or the format codes instead of breaking the zip.
    const book = (styles: string, cells: string) => storeZip([
      { name: 'xl/workbook.xml', bytes: enc('<workbook xmlns:r="r"><workbookPr date1904="1"/><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>') },
      { name: 'xl/_rels/workbook.xml.rels', bytes: enc('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>') },
      { name: 'xl/worksheets/sheet1.xml', bytes: enc(`<worksheet><sheetData><row r="1">${cells}</row></sheetData></worksheet>`) },
      { name: 'xl/styles.xml', bytes: enc(styles) },
    ]);
    const custom = '<styleSheet><numFmts count="3"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/><numFmt numFmtId="165" formatCode="[&gt;100]&quot;big&quot;;[&lt;0]&quot;neg&quot;;0.0%"/><numFmt numFmtId="166" formatCode="@&quot; units&quot;"/></numFmts><cellXfs count="5"><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="14"/><xf numFmtId="12"/><xf numFmtId="166"/></cellXfs></styleSheet>';
    const cells = '<c r="A1" s="0"><v>45000.5</v></c><c r="B1" s="1"><v>-5</v></c><c r="C1" s="2"><v>60</v></c><c r="D1" s="3"><v>3.75</v></c><c r="E1" s="4" t="inlineStr"><is><t>bolts</t></is></c>';
    return [book(custom, cells), enc('0.00E+00;[Red]\\(#,##0\\);"zero";@" units"')];
  },
  async invoke(bytes) {
    const { loadXlsxNumfmtKernel } = await import('../../packages/node-shell/src/xlsx-numfmt-node.ts');
    const { readXlsx } = await import('../../engine/src/xlsx-import.ts');
    const kernel = await loadXlsxNumfmtKernel();
    // The mutated bytes are read as a workbook (styles reader, batching) and, as text, as a raw format code.
    const code = new TextDecoder('latin1').decode(bytes.subarray(0, 400));
    kernel.format([{ value: 45000.5, formatCode: code, dateSystem: 1900 }, { value: 'text', formatCode: code, dateSystem: 1904 }, { value: -0.0042, formatCode: code, dateSystem: 1900 }]);
    readXlsx(bytes, { formatCell: kernel.formatCell });
  },
};
// Spreadsheet formulas (packages/node-shell/wasm/gridcraft-calc): formula text from a table cell or a
// workbook, and the JSON request that carries a formula. Contract: a value or an error on the cell, or a refusal
// message for the whole request; never a trap, a hang or a result of the wrong shape. Seeds are
// ordinary formulas and one small request; mutations reach the lexer, the parser, the reference
// forms, array constants, LET and LAMBDA, and the request reader.
export const formulaCalcTarget: FuzzTarget = {
  name: 'formula-calc',
  async seeds() {
    const enc = (t: string) => new TextEncoder().encode(t);
    const request = JSON.stringify({ now: 1_790_000_000_000, seed: 3, sheets: [{ name: 'Data', cells: [{ r: 0, c: 0, v: 2 }, { r: 1, c: 0, v: 'x' }, { r: 2, c: 0, f: 'SUM(A1:A2)' }] }] });
    return [
      enc('SUM(A1:A3)*IF(B2>1,"a","b")&TEXT(NOW(),"yyyy-mm-dd")'),
      enc("VLOOKUP(\"k\",'Sheet 2'!$A$1:$C$9,3,FALSE)+INDEX({1,2;3,4},2,1)"),
      enc('LET(x,SEQUENCE(3),y,x*2,SUM(y))+LAMBDA(a,a+1)(2)'),
      enc('XLOOKUP(1,A:A,B:B,"none")&SUMIFS(C2:C9,A2:A9,">=1",B2:B9,"<>")&Table1[[#This Row],[Col]]'),
      enc(request),
    ];
  },
  async invoke(bytes) {
    const { createCalcEngine } = await import('../../engine/src/calc.ts');
    const { compileGridcraftCalc, createGridcraftCalcRunner } = await import('../../packages/node-shell/src/gridcraft-calc.ts');
    const { readFile } = await import('node:fs/promises');
    fuzzCalc ??= (async () => {
      const wasm = await readFile(new URL('../../packages/node-shell/wasm/gridcraft-calc/gridcraft-calc.wasm', import.meta.url));
      const runner = createGridcraftCalcRunner(await compileGridcraftCalc(new Uint8Array(wasm)));
      return { runner, engine: createCalcEngine(runner, () => ({ now: 1_790_000_000_000, seed: 1 })) };
    })();
    const { runner, engine } = await fuzzCalc;
    // A trap is the one failure: the runner reports it with this message and a refusal never does.
    const notATrap = (error: unknown): void => { if (error instanceof Error && /stopped on this input/.test(error.message)) throw new WebAssembly.RuntimeError(error.message); };
    // As formula text in a cell beside data, so references resolve.
    const text = new TextDecoder().decode(bytes.subarray(0, 4096));
    try {
      const out = engine.evaluate({ sheets: [{ name: 'Data', cells: [{ r: 0, c: 0, v: 2 }, { r: 1, c: 0, v: 'x' }, { r: 0, c: 1, f: text }, { r: 1, c: 1, f: text, legacy: true }] }] });
      if (out.sheets.length !== 1 || out.sheets[0]!.cells.length < 2) throw new WebAssembly.RuntimeError('A formula request lost its cells.');
    } catch (error) { notATrap(error); if (error instanceof WebAssembly.RuntimeError) throw error; }
    // As the whole request body.
    try { runner(1, bytes); } catch (error) { notATrap(error); }
  },
};
let fuzzCalc: Promise<{ runner: import('../../engine/src/calc.ts').CalcRunner; engine: import('../../engine/src/calc.ts').CalcEngine }> | undefined;
// PatchMatch inpainting (packages/node-shell/wasm/inpaint). Mutated bytes become a small image and
// mask, and also a size header that disagrees with the lengths. A run must return a buffer of
// matching length or throw InpaintKernelError. Sizes stay small, so each case is quick.
export const inpaintTarget: FuzzTarget = {
  name: 'inpaint',
  async seeds() {
    const w = 24, h = 20, px = new Uint8Array(w * h * 4), mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { px[i * 4] = (i * 7) & 255; px[i * 4 + 1] = (i * 3) & 255; px[i * 4 + 2] = 120; px[i * 4 + 3] = 255; }
    for (let y = 8; y < 13; y++) for (let x = 9; x < 15; x++) mask[y * w + x] = 1;
    const out = new Uint8Array(8 + px.length + mask.length);
    new DataView(out.buffer).setUint32(0, w, true); new DataView(out.buffer).setUint32(4, h, true);
    out.set(px, 8); out.set(mask, 8 + px.length);
    return [out];
  },
  async invoke(bytes) {
    const { loadInpaintKernel } = await import('../../packages/node-shell/src/inpaint-node.ts');
    const { InpaintKernelError } = await import('../../packages/node-shell/src/inpaint.ts');
    const kernel = await loadInpaintKernel();
    if (bytes.length < 8) return;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const w = (dv.getUint32(0, true) % 40) + 1, h = (dv.getUint32(4, true) % 40) + 1;
    const pixels = new Uint8Array(w * h * 4), mask = new Uint8Array(w * h);
    pixels.set(bytes.subarray(8, 8 + pixels.length));
    mask.set(bytes.subarray(8 + pixels.length, 8 + pixels.length + mask.length));
    try {
      const out = kernel.fill(pixels, w, h, mask);
      if (out.length !== pixels.length) throw new Error('inpaint returned the wrong size');
    } catch (error) { if (!(error instanceof InpaintKernelError)) throw error; }
    // Sizes that disagree with the lengths must be refused.
    try { kernel.fill(bytes.subarray(8), dv.getUint32(0, true), dv.getUint32(4, true), bytes.subarray(0, 4)); } catch (error) { if (!(error instanceof InpaintKernelError)) throw error; }
  },
};
// Image trace (packages/node-shell/wasm/image-trace): pixels from the shell's own decoder, plus an
// 8-byte header (width, height) the module checks. Contract: a result the wire reader accepts or an
// ImageTraceError refusal; never a trap or a hang. Seeds are a tiny logo and a tiny line drawing;
// mutations reach the header (sizes that disagree with the length) and the pixel values.
export const imageTraceTarget: FuzzTarget = {
  name: 'image-trace',
  async seeds() {
    const { logoFixture, lineArtFixture } = await import('../helpers/image-trace-fixtures.ts');
    const pack = (f: { width: number; height: number; rgba: Uint8Array }) => {
      const out = new Uint8Array(8 + f.rgba.length);
      new DataView(out.buffer).setUint32(0, f.width, true); new DataView(out.buffer).setUint32(4, f.height, true);
      out.set(f.rgba, 8); return out;
    };
    return [pack(logoFixture(24)), pack(lineArtFixture(24))];
  },
  async invoke(bytes) {
    const { loadImageTraceKernel } = await import('../../packages/node-shell/src/image-trace-node.ts');
    const { ImageTraceError } = await import('../../engine/src/image-trace.ts');
    const kernel = await loadImageTraceKernel();
    if (bytes.length < 8) return;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // Small sizes only, so a mutated header does not ask the module for megapixels on every case.
    const w = (dv.getUint32(0, true) % 48) + 1, h = (dv.getUint32(4, true) % 48) + 1;
    const pixels = new Uint8Array(w * h * 4);
    pixels.set(bytes.subarray(8, 8 + pixels.length));
    for (const preset of ['logo', 'illustration', 'line-art', 'centreline'] as const) {
      try { kernel.trace(pixels, w, h, preset); } catch (error) { if (!(error instanceof ImageTraceError)) throw error; }
    }
    // The raw header path: the declared size and the length need not agree.
    try { kernel.trace(bytes.subarray(8), dv.getUint32(0, true), dv.getUint32(4, true), 'illustration'); } catch (error) { if (!(error instanceof ImageTraceError)) throw error; }
  },
};
// PDF accessibility check (packages/node-shell/wasm/pdf-a11y): reads an arbitrary user PDF.
// Contract: a report or a typed PdfAccessibilityError refusal; never a trap, a hang or an
// answer the transport cannot parse. Seeds are a small untagged PDF and a tagged one with a
// table and a figure, so mutations reach the xref reader, the content scan and the structure walk.
export const pdfA11yTarget: FuzzTarget = {
  name: 'pdf-a11y',
  async seeds() {
    const enc = (t: string) => new TextEncoder().encode(t);
    const build = (bodies: string[], root: string) => {
      let out = '%PDF-1.7\n'; const offsets: number[] = [];
      bodies.forEach((b, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; });
      const xref = out.length;
      out += `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
      return enc(`${out}trailer << /Size ${bodies.length + 1} /Root 1 0 R ${root} >>\nstartxref\n${xref}\n%%EOF\n`);
    };
    const stream = (d: string) => `<< /Length ${d.length} >>\nstream\n${d}\nendstream`;
    const page = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Annots [9 0 R] /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> >>';
    const content = '/Figure << /MCID 0 >> BDC 0 0 10 10 re f EMC /P << /MCID 1 >> BDC BT /F1 12 Tf 20 100 Td (Hi) Tj ET EMC';
    return [
      build(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>', stream('0 0 10 10 re f')], ''),
      build(['<< /Type /Catalog /Pages 2 0 R /StructTreeRoot 5 0 R /MarkInfo << /Marked true >> /Lang (en) >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', page, stream(content),
        '<< /Type /StructTreeRoot /K [6 0 R 7 0 R 8 0 R] >>', '<< /S /Figure /Pg 3 0 R /K 0 >>', '<< /S /P /Pg 3 0 R /K 1 >>', '<< /S /Table /Pg 3 0 R /K [] >>',
        '<< /Type /Annot /Subtype /Link /Rect [0 0 10 10] >>'], ''),
    ];
  },
  async invoke(bytes) {
    const { checkPdfAccessibility } = await import('../../packages/node-shell/src/pdf-a11y-node.ts');
    const { PdfAccessibilityError } = await import('../../packages/node-shell/src/pdf-a11y.ts');
    const { summarisePdfAccessibility } = await import('../../engine/src/pdf-accessibility.ts');
    try { summarisePdfAccessibility(await checkPdfAccessibility(bytes)); } catch (error) { if (!(error instanceof PdfAccessibilityError)) throw error; }
  },
};
// Keep text PDF redaction (packages/node-shell/wasm/pdf-a11y, operation 2, then the shell's own
// check): rewrites an arbitrary user PDF. Contract: a typed PdfKeepTextError refusal or a result
// the shell's check accepted; never a trap, a hang, or an answer without bytes. Seeds are
// generated PDFs with text, pictures and drawings, mutated with the boxes held fixed.
export const pdfRedactKeepTarget: FuzzTarget = {
  name: 'pdf-redact-keep',
  async seeds() {
    const { makeCorpusPdf } = await import('../lib-keep-text-corpus.ts');
    return [(await makeCorpusPdf(5)).bytes, (await makeCorpusPdf(9)).bytes];
  },
  async invoke(bytes) {
    const { loadPdfA11yKernel } = await import('../../packages/node-shell/src/pdf-a11y-node.ts');
    const { PdfKeepTextError } = await import('../../packages/node-shell/src/pdf-a11y.ts');
    const { redactKeepText } = await import('../../packages/node-shell/src/pdf-redact-keep.ts');
    const bars = [{ page: 1, x: 20, y: 40, w: 120, h: 30 }, { page: 1, x: 100, y: 200, w: 90, h: 60 }];
    try {
      const run = await redactKeepText(await loadPdfA11yKernel(), bytes, { bars } as never);
      if (!(run.bytes instanceof Uint8Array) || run.bytes.length === 0) throw new Error('an accepted result had no bytes');
    } catch (error) {
      if (!(error instanceof PdfKeepTextError)) throw error;
      // A trap is reported as a refusal; the fuzzer must still see it as the crash it is.
      if (error.cause instanceof WebAssembly.RuntimeError) throw error.cause;
    }
  },
};
// INDD to IDML converter (packages/node-shell/wasm/indd): the most untrusted binary the Design
// import touches. Contract: a typed InddError refusal or a conversion with warnings; never a
// trap, hang or output over the declared 128 MiB limit. Seeds are a signature-only page set and,
// when `node scripts/indd-corpus.ts fetch-fixtures` has run, the smallest open fixture.
export const inddTarget: FuzzTarget = {
  name: 'indd',
  async seeds() {
    const page = new Uint8Array(8 * 4096);
    page.set([0x06, 0x06, 0xed, 0xf5, 0xd8, 0x1d, 0x46, 0xe5, 0xbd, 0x31, 0xef, 0xe7, 0xfe, 0x74, 0xb7, 0x1d]);
    page.set(new TextEncoder().encode('DOCUMENT'), 16); page[24] = 1;
    new DataView(page.buffer).setUint32(0x118, 8, true);
    const seeds = [page];
    try {
      const { readFileSync } = await import('node:fs');
      seeds.push(new Uint8Array(readFileSync(new URL('../../plans/corpora/indd-fixtures/xmp-toolkit-bluesquare/BlueSquare.indd', import.meta.url))));
    } catch { /* The fixture is optional. */ }
    return seeds;
  },
  async invoke(bytes) {
    const { loadInddKernel } = await import('../../packages/node-shell/src/indd-node.ts');
    const { InddError } = await import('../../packages/node-shell/src/indd.ts');
    try { (await loadInddKernel()).convert(bytes, 'fuzz.indd'); }
    catch (error) {
      if (!(error instanceof InddError)) throw error;
      // A trap retires the instance; report it as the crash the runner classifies.
      if (error.code === 'crashed') throw new WebAssembly.RuntimeError(error.message);
    }
  },
};
// Camera raw decoder (packages/node-shell/wasm/camera-raw): untrusted camera files, TIFF IFD chains,
// lossless and lossy JPEG tiles and vendor maker notes. Contract: a typed CameraRawError refusal or a
// developed picture within the declared 512 MiB module memory; never a trap, hang or oversized
// result. Seeds are small synthetic Bayer DNG and TIFF/EP files, so a run takes the same time everywhere.
export const cameraRawTarget: FuzzTarget = {
  name: 'camera-raw',
  async seeds() {
    const { buildDng } = await import('../camera-raw-fixtures.ts');
    const scene = (x: number, y: number): [number, number, number] => [x / 24, y / 16, 0.4];
    return [
      buildDng({ width: 24, height: 16, scene, iso: 400, exposureTime: [1, 125], orientation: 6 }),
      buildDng({ width: 24, height: 16, scene, dng: false, make: 'NIKON CORPORATION', model: 'NIKON D-TEST' }),
    ];
  },
  async invoke(bytes) {
    const { loadCameraRawKernel } = await import('../../packages/node-shell/src/camera-raw-node.ts');
    const { CameraRawError } = await import('../../packages/node-shell/src/camera-raw.ts');
    try { (await loadCameraRawKernel()).open(bytes, 'fast'); }
    catch (error) {
      if (!(error instanceof CameraRawError)) throw error;
      // A trap retires the instance; report it as the crash the runner classifies.
      if (error.code === 'crashed') throw new WebAssembly.RuntimeError(error.message);
    }
  },
};
// DXF reader (packages/node-shell/wasm/dxf): untrusted CAD files. Contract: a typed DxfError refusal or
// a flat entity list that the flattener and the Design mapper then handle; never a trap, hang or
// output over the declared limits. Seeds are synthetic ASCII, binary R13+ and binary R12 drawings.
export const dxfTarget: FuzzTarget = {
  name: 'dxf',
  async seeds() {
    const f = await import('../fixtures/dxf/synthetic.ts');
    const ascii = f.dxfText({
      layers: [{ name: 'WALLS', aci: 1 }, { name: 'TEXT', aci: 3, flags: 1 }],
      styles: [{ name: 'PLAN', font: 'arial.ttf', typeface: 'Arial' }, { name: 'OLD', font: 'simplex.shx' }],
      blocks: [{ name: 'DOOR', base: [1, 0], entities: f.line(1, 0, 3, 0) }, { name: 'SITE', xref: 'site.dwg' }],
      entities: [
        ...f.line(0, 0, 10, 0, 'WALLS'), ...f.circle(5, 5, 2), ...f.arc(0, 0, 4, 10, 80), ...f.ellipse(2, 2, 3, 0, 0.5),
        ...f.lwpolyline([[0, 0, 0.5], [4, 0], [4, 3]], true), ...f.polyline([[0, 0], [2, 1, 0.3], [4, 0]]),
        ...f.spline(3, [0, 0, 0, 0, 1, 1, 1, 1], [[0, 0], [1, 2], [2, -2], [3, 0]]), ...f.fitSpline([[0, 0], [1, 1], [2, 0]]),
        ...f.text(1, 1, 0.5, 'Hall', 'PLAN'), ...f.mtext(2, 2, 0.5, '{\\fCalibri|b0;Living\\PRoom}', 'PLAN'),
        ...f.insert('DOOR', 3, 3, '0', [[41, 2], [50, 90], [70, 2], [44, 3]]), ...f.insert('SITE', 0, 0),
        [0, 'HATCH'], [8, 'WALLS'],
      ],
    });
    return [new TextEncoder().encode(ascii), f.dxfBinary(ascii), f.dxfBinary(ascii, true)];
  },
  async invoke(bytes) {
    const { loadDxfKernel } = await import('../../packages/node-shell/src/dxf-node.ts');
    const { DxfError } = await import('../../packages/node-shell/src/dxf.ts');
    const { flattenDxf } = await import('../../engine/src/dxf-import.ts');
    const { dxfToDesign } = await import('../../engine/src/dxf-design.ts');
    let raw: Parameters<typeof flattenDxf>[0];
    try { raw = (await loadDxfKernel()).read(bytes); }
    catch (error) {
      if (!(error instanceof DxfError)) throw error;
      // A trap retires the instance; report it as the crash the runner classifies.
      if (error.code === 'crashed') throw new WebAssembly.RuntimeError(error.message);
      return;
    }
    dxfToDesign(flattenDxf(raw));
  },
};
// Affinity reader (packages/node-shell/wasm/affinity): untrusted container, zstd/zlib entries and a
// tagged object stream. Contract: a typed AffinityError refusal or a result under the declared
// limits; never a trap, hang or oversized response. Seeds are a header-only container and, when
// `node scripts/affinity-corpus.ts fetch` has run, the smallest public documents.
export const affinityTarget: FuzzTarget = {
  name: 'affinity',
  async seeds() {
    const head = new Uint8Array(96), v = new DataView(head.buffer);
    head.set([0x00, 0xff, 0x4b, 0x41]); v.setUint16(4, 12, true); head.set(new TextEncoder().encode('nsrP'), 8); head.set(new TextEncoder().encode('#Inf'), 12);
    v.setBigUint64(16, 72n, true); head.set(new TextEncoder().encode('Prot'), 64);
    const seeds = [head];
    try {
      const { readFileSync, readdirSync, statSync } = await import('node:fs');
      const dir = new URL('../../plans/corpora/affinity/', import.meta.url);
      const files = readdirSync(dir).filter(f => /\.(af|afdesign)$/.test(f)).map(f => ({ f, size: statSync(new URL(f, dir)).size })).sort((a, b) => a.size - b.size).slice(0, 4);
      for (const { f } of files) seeds.push(new Uint8Array(readFileSync(new URL(f, dir))));
    } catch { /* The corpus is optional. */ }
    return seeds;
  },
  async invoke(bytes) {
    const { loadAffinityKernel } = await import('../../packages/node-shell/src/affinity-node.ts');
    const { AffinityError } = await import('../../packages/node-shell/src/affinity.ts');
    try {
      const kernel = await loadAffinityKernel();
      kernel.inspect(bytes, 'fuzz.af');
      kernel.model(bytes);
    } catch (error) {
      if (!(error instanceof AffinityError)) throw error;
      // A trap retires the instance; report it as the crash the runner classifies.
      if (error.code === 'crashed') throw new WebAssembly.RuntimeError(error.message);
    }
  },
};
export const idmlReadTarget: FuzzTarget = {
  name: 'idml-read',
  async seeds() {
    const { storeZip } = await import('../../engine/src/zip.ts');
    const encode = (s: string) => new TextEncoder().encode(s);
    const ns = 'xmlns:p="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging"';
    const geometry = '<Properties><PathGeometry><PathPointType Anchor="20 30"/><PathPointType Anchor="200 250"/></PathGeometry></Properties>';
    const plain = storeZip([
      { name: 'designmap.xml', bytes: encode(`<Document ${ns}><p:Spread src="Spreads/a.xml"/></Document>`) },
      { name: 'Spreads/a.xml', bytes: encode(`<Spread><Page GeometricBounds="0 0 600 400"/><Rectangle FillColor="Color/Black">${geometry}</Rectangle></Spread>`) },
    ]);
    // Styles with a BasedOn chain, a master page item, a table in a story and an object style.
    const rich = storeZip([
      { name: 'designmap.xml', bytes: encode(`<Document ${ns}><p:Styles src="Resources/Styles.xml"/><p:MasterSpread src="MasterSpreads/m.xml"/><p:Story src="Stories/t.xml"/><p:Spread src="Spreads/a.xml"/></Document>`) },
      { name: 'Resources/Styles.xml', bytes: encode('<Styles><ParagraphStyle Self="ParagraphStyle/A" PointSize="12"><Properties><BasedOn type="object">ParagraphStyle/B</BasedOn></Properties></ParagraphStyle><ParagraphStyle Self="ParagraphStyle/B" FontStyle="Bold"><Properties><BasedOn type="object">ParagraphStyle/A</BasedOn></Properties></ParagraphStyle><ObjectStyle Self="ObjectStyle/O" FillColor="Color/Black" StrokeWeight="2" CornerOption="RoundedCorner" CornerRadius="4"/></Styles>') },
      { name: 'MasterSpreads/m.xml', bytes: encode(`<MasterSpread Self="MasterSpread/m"><Page GeometricBounds="0 0 600 400" AppliedMaster="MasterSpread/m"/><Rectangle Self="mr" FillColor="Color/Black">${geometry}</Rectangle></MasterSpread>`) },
      { name: 'Stories/t.xml', bytes: encode('<Story Self="t"><ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/A"><CharacterStyleRange><Content>Hello</Content><Br/><Table Self="tb"><Row Self="r" Name="0" SingleRowHeight="20"/><Column Self="c" Name="0" SingleColumnWidth="40"/><Cell Self="x" Name="0:0" RowSpan="1" ColumnSpan="1"><ParagraphStyleRange><CharacterStyleRange><Content>Cell</Content></CharacterStyleRange></ParagraphStyleRange></Cell></Table></CharacterStyleRange></ParagraphStyleRange></Story>') },
      { name: 'Spreads/a.xml', bytes: encode(`<Spread><Page GeometricBounds="0 0 600 400" AppliedMaster="MasterSpread/m"/><Rectangle AppliedObjectStyle="ObjectStyle/O">${geometry}</Rectangle><TextFrame ParentStory="t">${geometry}</TextFrame></Spread>`) },
    ]);
    return [plain, rich];
  },
  async invoke(bytes) {
    const { readZip } = await import('../../engine/src/zip.ts');
    const { readIdmlSpreads } = await import('../../engine/src/idml-read.ts');
    const parts = readZip(bytes, { maxInputBytes: 8 * 1024 * 1024, maxTotalBytes: 8 * 1024 * 1024, maxEntryBytes: 1024 * 1024, maxEntries: 256 });
    await readIdmlSpreads(Object.fromEntries(parts.map(p => [p.name, p.bytes])), parseXml);
  },
};
const b64urlOf = (b: Uint8Array): string => {
  let bin = '';
  for (const x of b) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const rondoSourceTarget: FuzzTarget = {
  name: 'rondo-source',
  async seeds() {
    const canonical = rondoSourceBytes({ schemaVersion: 1, format: 'rondocode', name: 'acid', lang: 'rondo', code: 'synth acid\n  saw\n\nplay acid\n  0 3 5\n' });
    return [canonical, bytesOf(JSON.stringify({ name: 'groove', code: "p('d', note('c2'))" })), bytesOf('play acid\n  0 3 5\n')];
  },
  async invoke(bytes) {
    // One buffer reaches all three readers: as a canonical/project file, as rondo
    // source, and as the payload of a share link under each scheme letter.
    for (const name of ['x.rondo.json', 'x.rondo']) {
      try { rondoFromFile(bytes, name); } catch (e) { if (!(e instanceof Error)) throw e; }
    }
    for (const scheme of ['p', 'd', 'u']) {
      try { rondoFromShareLink(`https://rondocode.com/#s=${scheme}${b64urlOf(bytes)}`); } catch (e) { if (!(e instanceof Error)) throw e; }
    }
  },
};

export const rondoStagedTarget: FuzzTarget = {
  name: 'rondo-staged',
  async seeds() {
    const graph = { nodes: [{ id: 0, type: 'sine', inputs: { freq: 440 } }, { id: 1, type: 'delay', inputs: { in: { node: 0 } }, config: { maxTime: 0.5 } }], out: 1, params: [{ name: 'cutoff', default: 800, min: 80, max: 8000 }] };
    return [bytesOf(JSON.stringify({
      ok: true, cps: 0.5,
      synths: { __map: [['s', { graph, maxVoices: 4 }]] },
      events: { __map: [['s', [{ time: 0, type: 'noteOn', note: 60, velocity: 1 }, { time: 0.4, type: 'param', name: 'cutoff', value: 900 }, { time: 0.5, type: 'noteOff', note: 60 }]]] },
      buses: { __map: [['space', { graph, gain: 0.5 }]] },
      sends: [{ synth: 's', bus: 'space', amount: 0.3 }],
      sidechain: { source: 's', depth: 0.5, releaseMs: 120 },
      wavetables: { mine: [[1, 0.5, 0.25]] },
    }))];
  },
  async invoke(bytes) {
    // The validator's input is a string the vm wrote, so any UTF-8 is fair game.
    parseStaged(new TextDecoder('utf-8').decode(bytes), 10);
  },
};

// The lolly-render crate through its Node binding (tests/fuzz/lolly-render-targets.ts):
// the envelope reader with admission, then each picture decoder on a placed picture.
export const lollyRenderEnvelopeTarget: FuzzTarget = {
  name: 'lolly-render-envelope',
  seeds: lollyRenderEnvelopeSeeds,
  async invoke(bytes) { invokeLollyRenderEnvelope(bytes); },
  unavailable: lollyRenderUnavailable,
};
export const lollyRenderPngTarget: FuzzTarget = { name: 'lolly-render-png', seeds: lollyRenderPictureSeeds('png'), invoke: invokeLollyRenderPicture('png'), unavailable: lollyRenderUnavailable };
export const lollyRenderJpegTarget: FuzzTarget = { name: 'lolly-render-jpeg', seeds: lollyRenderPictureSeeds('jpeg'), invoke: invokeLollyRenderPicture('jpeg'), unavailable: lollyRenderUnavailable };
export const lollyRenderWebpTarget: FuzzTarget = { name: 'lolly-render-webp', seeds: lollyRenderPictureSeeds('webp'), invoke: invokeLollyRenderPicture('webp'), unavailable: lollyRenderUnavailable };

export const layoutAbiTarget: FuzzTarget = {
  name: 'layout-abi',
  seeds: layoutAbiSeeds,
  async invoke(bytes) { await invokeLayoutAbi(bytes); },
};
export const penpotLayoutTarget: FuzzTarget = {
  name: 'penpot-layout',
  seeds: penpotLayoutSeeds,
  async invoke(bytes) { await invokePenpotLayoutEvaluation(bytes); },
};
export const designGuidesTarget: FuzzTarget = {
  name: 'design-guides',
  seeds: designGuideSeeds,
  async invoke(bytes) { invokeDesignGuides(bytes); },
};

export const designHierarchyTarget: FuzzTarget = { name: 'design-hierarchy', seeds: designHierarchySeeds, async invoke(bytes) { invokeDesignHierarchy(bytes); } };
export const lollyHierarchyTarget: FuzzTarget = { name: 'lolly-hierarchy', seeds: lollyHierarchySeeds, async invoke(bytes) { await invokeLollyHierarchy(bytes); } };

export const fontInspectTarget: FuzzTarget = {
  name: 'font-inspect',
  async seeds() {
    const outfit = new Uint8Array(readFileSync(new URL('../../shells/web/public/fonts/Outfit[wght].ttf', import.meta.url)));
    // The crafted seeds stay under the harness's 64 KB hang-check size: 4,000
    // overlapping full-range format 4 segments, and format 12 groups that overlap.
    const overlap12 = cmap12Font([[0x41, 0x5a, 1], ...Array.from({ length: 2000 }, () => [0, 0x10ffff, 1] as const)], 27);
    return [outfit, sfntToWoff(outfit), overlappingCmap4Font(4000, { glyphArray: 4096 }), overlap12];
  },
  // Contract: a coded Error for anything unreadable; never a hang or an unbounded allocation.
  async invoke(bytes) { inspectFont(bytes); glyphsForText(bytes, 'Hello, Wörld'); },
};

// WOFF2 preflight (packages/node-shell/src/woff2.ts): the header, table directory and
// collection directory of a WOFF2 file, read before the WebAssembly decoder runs.
// Contract: facts within the limits, or a Woff2Error; never a hang or an unbounded
// allocation. The decoder itself has its own two targets below.
export const woff2PreflightTarget: FuzzTarget = {
  name: 'woff2-preflight',
  async seeds() {
    const webfont = new Uint8Array(readFileSync(new URL('../../shells/web/public/fonts/Outfit-latin-ext[wght].woff2', import.meta.url)));
    // A collection header: two fonts sharing head (0) and pointing at glyf (1) and loca (2).
    const collection = concat([
      u32be(0x774f4632), u32be(0x74746366), u32be(0), Uint8Array.of(0, 3, 0, 0), u32be(0), u32be(8),
      new Uint8Array(24),
      Uint8Array.of(0x01, 54, 0x0a, 100, 80, 0x0b, 20, 0),
      u32be(0x00010000), Uint8Array.of(2), Uint8Array.of(3), u32be(0x00010000), Uint8Array.of(0, 1, 2), Uint8Array.of(3), u32be(0x00010000), Uint8Array.of(0, 1, 2),
      new Uint8Array(8 + 3), // eight bytes of compressed data, padded to a four-byte boundary
    ]);
    new DataView(collection.buffer).setUint32(8, collection.length);
    return [webfont, collection];
  },
  async invoke(bytes) {
    const { preflightWoff2, Woff2Error } = await import('../../packages/node-shell/src/woff2.ts');
    try {
      const facts = preflightWoff2(bytes);
      if (facts.uncompressedSize > 30 * 1024 * 1024 || facts.headerBytes > 30 * 1024 * 1024) throw new Error('preflight accepted a size over its limit');
    } catch (error) {
      if (!(error instanceof Woff2Error)) throw error;
    }
  },
};

// WOFF2 decoder module (packages/node-shell/wasm/woff2-kernel: wuff with brotli-decompressor), fed
// directly, without the preflight in front of the module, each input in a fresh instance, as
// the shells run the module. Contract: sfnt bytes or an Error carrying the module's reason; never a
// trap (a panic or a failed allocation inside the module), a hang or an unbounded allocation.
let woff2Kernel: Promise<WebAssembly.Module> | undefined;
async function decodeInWoff2Kernel(bytes: Uint8Array): Promise<Uint8Array> {
  const { compileWoff2Kernel, decodeWithWoff2Kernel } = await import('../../packages/node-shell/src/woff2-kernel.ts');
  woff2Kernel ??= compileWoff2Kernel(new Uint8Array(readFileSync(new URL('../../packages/node-shell/wasm/woff2-kernel/woff2-kernel.wasm', import.meta.url))));
  return decodeWithWoff2Kernel(await woff2Kernel, bytes);
}
const WOFF2_SEED_FONT = new URL('../../shells/web/public/fonts/Outfit-latin-ext[wght].woff2', import.meta.url);

/** A TrueType collection of `fonts`, each with its own copy of every table. */
function ttcOf(fonts: Uint8Array[]): Uint8Array {
  const directories = fonts.map((font) => new Uint8Array(font.subarray(0, 12 + 16 * new DataView(font.buffer, font.byteOffset).getUint16(4))));
  let offset = 12 + 4 * fonts.length + directories.reduce((n, d) => n + d.length, 0);
  const parts: Array<{ at: number; bytes: Uint8Array }> = [];
  fonts.forEach((font, f) => {
    const view = new DataView(font.buffer, font.byteOffset, font.byteLength), dir = new DataView(directories[f]!.buffer);
    for (let i = 0; i < view.getUint16(4); i++) {
      const from = view.getUint32(12 + 16 * i + 8), length = view.getUint32(12 + 16 * i + 12);
      offset = (offset + 3) & ~3;
      dir.setUint32(12 + 16 * i + 8, offset);
      parts.push({ at: offset, bytes: font.subarray(from, from + length) });
      offset += length;
    }
  });
  const out = new Uint8Array((offset + 3) & ~3), view = new DataView(out.buffer);
  view.setUint32(0, 0x74746366); view.setUint32(4, 0x00010000); view.setUint32(8, fonts.length);
  let at = 12 + 4 * fonts.length;
  directories.forEach((d, i) => { view.setUint32(12 + 4 * i, at); out.set(d, at); at += d.length; });
  for (const part of parts) out.set(part.bytes, part.at);
  return out;
}

// `woff2-decode` mutates whole files: the header and directory reach wuff's readers and the
// compressed block reaches the Brotli decoder. Seeds: a real webfont, the same tables
// compressed again at another quality, and a two-font collection that shares its tables.
export const woff2DecodeTarget: FuzzTarget = {
  name: 'woff2-decode',
  async seeds() {
    const webfont = new Uint8Array(readFileSync(WOFF2_SEED_FONT));
    const sfnt = await decodeInWoff2Kernel(webfont);
    const { compress } = await import('woff2-encoder') as { compress(bytes: Uint8Array): Promise<Uint8Array> };
    return [webfont, woff2Rebuild(woff2Unpack(webfont)), await compress(ttcOf([sfnt, sfnt]))];
  },
  async invoke(bytes) { await decodeInWoff2Kernel(bytes); },
};

/**
 * `woff2-rebuild` mutates the decompressed tables instead: an input is the file's header and
 * directory, then the raw table stream, which invoke() compresses again, so the mutations
 * reach the glyf, loca and hmtx rebuilding rather than stopping in the Brotli decoder.
 * Layout: u32 big-endian header length, the header and directory, the table stream.
 */
function woff2Unpack(webfont: Uint8Array): Uint8Array {
  const view = new DataView(webfont.buffer, webfont.byteOffset, webfont.byteLength);
  const compressedLength = view.getUint32(20);
  // The table directory ends where the compressed block starts: read it the way the preflight does.
  let at = 48;
  const tables = view.getUint16(12);
  const base128 = (): void => { while (webfont[at++]! & 0x80) { /* continuation */ } };
  for (let i = 0; i < tables; i++) {
    const flags = webfont[at++]!;
    if ((flags & 0x3f) === 0x3f) at += 4;
    const known = flags & 0x3f, version = flags >> 6;
    const transformed = known === 10 || known === 11 ? version === 0 : version !== 0;
    base128();
    if (transformed) base128();
  }
  const head = webfont.subarray(0, at);
  const stream = new Uint8Array(brotliDecompressSync(webfont.subarray(at, at + compressedLength)));
  return concat([u32be(head.length), head, stream]);
}
function woff2Rebuild(unpacked: Uint8Array): Uint8Array {
  if (unpacked.length < 4) return unpacked;
  const headLength = new DataView(unpacked.buffer, unpacked.byteOffset).getUint32(0);
  if (headLength < 48 || headLength > unpacked.length - 4) return unpacked.subarray(4);
  const head = new Uint8Array(unpacked.subarray(4, 4 + headLength));
  const stream = brotliCompressSync(unpacked.subarray(4 + headLength), { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 1 } });
  const size = (head.length + stream.length + 3) & ~3;
  const file = new Uint8Array(size);
  file.set(head);
  file.set(stream, head.length);
  const view = new DataView(file.buffer);
  view.setUint32(8, size);
  view.setUint32(20, stream.length);
  for (const field of [28, 32, 36, 40, 44]) view.setUint32(field, 0); // no metadata or private block
  return file;
}
export const woff2RebuildTarget: FuzzTarget = {
  name: 'woff2-rebuild',
  async seeds() {
    const seed = woff2Unpack(new Uint8Array(readFileSync(WOFF2_SEED_FONT)));
    // The unchanged seed must decode, so a module that fails to load cannot pass for clean refusals.
    await decodeInWoff2Kernel(woff2Rebuild(seed));
    return [seed];
  },
  async invoke(bytes) { await decodeInWoff2Kernel(woff2Rebuild(bytes)); },
};

// Audio DSP module (packages/node-shell/wasm/audio-dsp): the raw byte ABI that the decoded PCM
// of an untrusted recording reaches through the shell. Contract: a status 0 or 1 reply with a
// bounded result; never a trap, hang or unbounded allocation. Each call gets a fresh instance
// that already holds a meter (handle 1) and a repair chain (handle 2), so mutated process,
// read and flush requests reach real state. The first input byte picks the operation.
export const audioDspTarget: FuzzTarget = {
  name: 'audio-dsp',
  async seeds() {
    const enc = new TextEncoder();
    const req = (op: number, json: string, floats: number[] = []): Uint8Array => {
      const head = enc.encode(json);
      const out = new Uint8Array(1 + 4 + head.length + floats.length * 4);
      out[0] = op;
      new DataView(out.buffer).setUint32(1, head.length, true);
      out.set(head, 5);
      for (let i = 0; i < floats.length; i++) new DataView(out.buffer).setFloat32(5 + head.length + i * 4, floats[i]!, true);
      return out;
    };
    const wave = Array.from({ length: 480 }, (_, i) => 0.2 * Math.sin(i / 7));
    return [
      req(1, '{"sampleRate":48000,"channels":2,"series":true}'),
      req(2, '{"handle":1}', wave),
      req(3, '{"handle":1}'),
      req(4, '{"sampleRate":44100,"channels":1,"chain":[{"id":"dehum","params":{"frequency":1}},{"id":"denoise"},{"id":"deesser"},{"id":"dereverb"},{"id":"declick"}]}'),
      req(5, '{"handle":2}', wave),
      req(6, '{"handle":2}'),
      req(7, '{"sampleRate":8000,"framesA":240,"maxLag":100}', wave),
      req(8, '{"handle":1}'),
    ];
  },
  async invoke(bytes) {
    const { readFileSync } = await import('node:fs');
    const wasm = new WebAssembly.Module(readFileSync(new URL('../../packages/node-shell/wasm/audio-dsp/audio-dsp.wasm', import.meta.url)));
    const api = new WebAssembly.Instance(wasm, {}).exports as unknown as {
      memory: WebAssembly.Memory; audio_dsp_alloc(n: number): number; audio_dsp_free(p: number): void;
      audio_dsp_run(p: number, n: number, op: number): number; audio_dsp_result_len(): number;
    };
    const send = (op: number, body: Uint8Array): number => {
      if (!body.length) return -1;
      const p = api.audio_dsp_alloc(body.length);
      if (!p) return -1;
      new Uint8Array(api.memory.buffer, p, body.length).set(body);
      const status = api.audio_dsp_run(p, body.length, op);
      api.audio_dsp_free(p);
      return status;
    };
    const json = (text: string): Uint8Array => {
      const head = new TextEncoder().encode(text);
      const out = new Uint8Array(4 + head.length);
      new DataView(out.buffer).setUint32(0, head.length, true);
      out.set(head, 4);
      return out;
    };
    send(1, json('{"sampleRate":48000,"channels":2,"series":true}'));
    send(4, json('{"sampleRate":48000,"channels":1,"chain":[{"id":"denoise"},{"id":"dehum"},{"id":"declick"}]}'));
    const status = send(bytes[0]! % 9, bytes.subarray(1));
    if (status !== -1 && status !== 0 && status !== 1) throw new Error(`audio-dsp: unexpected status ${status}`);
    if (api.audio_dsp_result_len() > 160 * 1024 * 1024) throw new Error('audio-dsp: oversized result');
  },
};

export const captionsSccTarget: FuzzTarget = {
  name: 'captions-scc',
  async seeds() {
    const { cuesToScc } = await import('../../engine/src/captions-scc.ts');
    const cues = [{ start: 3, end: 5, text: 'Hello, world' }, { start: 5, end: 8.5, text: 'Ñandú ♪ {x}\nsecond line' }, { start: 70, end: 72, text: 'After the minute' }];
    return [new TextEncoder().encode(cuesToScc(cues).text), new TextEncoder().encode(cuesToScc(cues, { dropFrame: false }).text),
      new TextEncoder().encode('Scenarist_SCC V1.0\n\n00:00:00:00\t9425 9425 94ad 94ad c1c2 94ad 94ad 4344\n\n00:00:02:00\t942c 942c\n')];
  },
  async invoke(bytes) {
    const { sccToCues, cuesToScc } = await import('../../engine/src/captions-scc.ts');
    const { cues } = sccToCues(new TextDecoder().decode(bytes));
    cuesToScc(cues, { onUnsupported: 'replace' });
  },
};
export const intentTarget: FuzzTarget = {
  name: 'intent',
  async seeds() {
    const direct = { version: 1, purpose: 'direct', surfaces: [{ id: 'social-square', format: 'svg' }], content: { url: 'https://example.com' }, occasion: 'Launch' };
    const sized = { version: 1, purpose: 'offer', surfaces: [{ width: 210, height: 297, unit: 'mm' }], content: { data: { columns: ['a'], rows: [['1']] }, heading: 'H' }, language: 'de-DE', prefer: { toolId: 'b' } };
    const prompt = { version: 1, prompt: 'A card for the spring launch', recordPrompt: false };
    const sidecar = { version: 1, intents: [{ purpose: 'offer', needs: ['data'], roles: { data: 'rows' }, set: { rows: '' }, surfaces: { slide: {} } }] };
    return [direct, sized, prompt, sidecar].map((value) => new TextEncoder().encode(JSON.stringify(value)));
  },
  async invoke(bytes) {
    const { resolveIntent, parseToolIntents, IntentInvalidError } = await import('../../engine/src/intent.ts');
    parseToolIntents(new TextDecoder().decode(bytes));
    const tools = [
      { id: 'a', version: '1', inputs: [{ id: 'url', type: 'url', required: true }, { id: 'heading', type: 'text', default: 'Sample' }], render: { width: 600, height: 600, formats: ['svg', 'png'] }, intents: [{ purpose: 'direct' as const, needs: ['url'] }] },
      { id: 'b', version: '1', inputs: [{ id: 'rows', type: 'table' }, { id: 'heading', type: 'text' }, { id: 'size', type: 'select', options: [{ value: 'a4', width: 210, height: 297, unit: 'mm' }] }, { id: 'language', type: 'select', options: [{ value: 'de' }] }], render: { width: 794, height: 1123, formats: ['pdf'], followsCanvasSize: true }, intents: [{ purpose: 'offer' as const, roles: { data: 'rows' } }] },
    ];
    let value: unknown;
    try { value = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
    try {
      const answer = await resolveIntent(value, tools);
      // The answer must survive what every caller does with it next.
      JSON.stringify(answer);
    } catch (err) {
      if (!(err instanceof IntentInvalidError)) throw err;
    }
  },
};
export const captionsTtmlTarget: FuzzTarget = {
  name: 'captions-ttml',
  async seeds() {
    const { cuesToTtml } = await import('../../engine/src/captions-ttml.ts');
    const cues = [{ start: 1, end: 2.5, text: 'Hello & goodbye' }, { start: 3, end: 4, text: 'Two\nlines' }];
    const timed = '<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttp="http://www.w3.org/ns/ttml#parameter" ttp:frameRate="30" ttp:frameRateMultiplier="1000 1001"><body begin="5s"><div begin="00:00:01:15"><p begin="30t" end="60t">x<br/><span begin="1s" end="2s">y</span></p></div></body></tt>';
    return [new TextEncoder().encode(cuesToTtml(cues)), new TextEncoder().encode(timed)];
  },
  async invoke(bytes) {
    const { ttmlToCues, cuesToTtml } = await import('../../engine/src/captions-ttml.ts');
    const { cues } = ttmlToCues(new TextDecoder().decode(bytes), parseXml);
    cuesToTtml(cues);
  },
};

const DESIGN_MD_FENCED = '---\nname: Seed\n---\n\n## Colors\n\n```yaml\ncolors:\n  primary: "#112233"\n  accent: "{colors.primary}"\n```\n\n## Typography\n\n```yaml\ntypography:\n  body-md:\n    fontFamily: Inter\n    fontSize: 16px\n```\n';

export const designMdTarget: FuzzTarget = {
  name: 'design-md',
  async seeds() {
    const { writeDesignMd } = await import('../../engine/src/design-md.ts');
    const { deriveBrandTokens } = await import('../../engine/src/brand-derive.ts');
    const written = writeDesignMd({ doc: deriveBrandTokens({ primary: '#7c3aed', name: 'Seed' }), name: 'Seed' });
    // A file with a colour role block, so the mutations reach the block's reader and the rebuild.
    const roles = writeDesignMd({ doc: JSON.parse(readFileSync(new URL('../fixtures/colour-roles/wefthouse.tokens.json', import.meta.url), 'utf8')), name: 'Seed', selection: { colourway: 'madder', '': 'dark' } });
    return [new TextEncoder().encode(written), new TextEncoder().encode(DESIGN_MD_FENCED), new TextEncoder().encode(roles)];
  },
  async invoke(bytes) {
    const { parseDesignMd } = await import('../../engine/src/design-md.ts');
    const parsed = parseDesignMd(new TextDecoder().decode(bytes));
    if (parsed.ok) createTokenSet(parsed.proposal.tokens);
  },
};

export const ALL_TARGETS: FuzzTarget[] = [
  designMdTarget,
  layoutAbiTarget, penpotLayoutTarget, designGuidesTarget, designHierarchyTarget, lollyHierarchyTarget,
  adobeXmlTarget, timelineEdlTarget, timelineOtioTarget, timelineFcpxmlTarget, adobePsdTarget, xlsxNumfmtTarget, formulaCalcTarget, pdfA11yTarget, pdfRedactKeepTarget, inddTarget, cameraRawTarget, affinityTarget, dxfTarget, idmlReadTarget, captionsSccTarget, captionsTtmlTarget, inpaintTarget,
  motionCuesTarget, motionParamsTarget, mcpNegotiationTarget,
  textSourceTarget, textDocumentTarget, textFrameTarget, vectorPaintTarget,
  deepImageTarget, emojiBundleTarget, jxlTarget,
  lottieEditsTarget,
  lottieTarget,
  emojiPackTarget, emojiSvgTarget, emojiTextTarget,
  prepareTarget, c2paVerifyTarget, cborTarget, mediaSniffTarget, outputFactsTarget, pdfMapTarget, pdfDerivedTarget, x509Target,
  fileMetadataTarget, stripMetadataTarget, stripAudioTarget, videoMetaTarget, dataImportTarget, colorTableTarget, brandImportTarget, brandReferenceTarget, tarReadTarget,
  epubReadTarget, jpegStructureTarget,
  rasterDecodeTarget,
  pptxReadTarget, pptxPatchTarget, pptxBridgeTarget, iccTarget,
  derReadTarget, c2paExtractTarget, c2paContainersTarget, urlPackTarget, wavTarget, videoProbeTarget,
  depthHintTarget, gltfContainerTarget, lutParseTarget, psdTarget, psdDescriptorTarget, xcfTarget, docxReadTarget,
  svgReadersTarget, keyframesTarget, presentInteractTarget, midiTarget, smfTarget, zzfxmTarget, rondoSourceTarget, rondoStagedTarget,
  radianceTarget, sealTarget, pngUnfilterTarget, watermarkAnalysisTarget,
  geomTarget, svgItemsTarget, fontInspectTarget, woff2PreflightTarget, woff2DecodeTarget, woff2RebuildTarget, audioDspTarget, imageTraceTarget, intentTarget,
  lollyRenderEnvelopeTarget, lollyRenderPngTarget, lollyRenderJpegTarget, lollyRenderWebpTarget,
];
export const TARGETS_BY_NAME: Record<string, FuzzTarget> = Object.fromEntries(ALL_TARGETS.map((t) => [t.name, t]));
