// SPDX-License-Identifier: MPL-2.0
/**
 * URL mode.
 *
 * Every tool's input state must be expressible as URL params. This module
 * handles the round-trip.
 *
 *   tooldomain.com/qr-codes/?url=https://example.com&theme=dark&format=png&export
 *
 * The CLI shell uses the SAME conversion - CLI is just URL mode under a
 * different transport. This guarantees CLI and GUI never drift.
 *
 * Reserved param names (not used as inputs):
 *   - `format` - output format (png/svg/pdf/...) used by export and copy
 *   - `export` - presence flag: trigger an immediate download on load
 *   - `copy` - presence flag: arm copy-to-clipboard on first interaction
 *   - `full` - presence flag: open in fullscreen (sidebar collapsed)
 *   - `iframe` - presence flag: show only the tool's rendered output, for a tool
 *                  shown inside another page. Implies `full`, removes every piece of
 *                  shell chrome, and keeps nothing: no saved session, history,
 *                  metrics, sounds or address-bar rewrites. `export`, `copy`,
 *                  `options`, `present` and `slot` are ignored alongside the flag. Shells
 *                  stamp `data-lolly-iframe` on <html> for tools to read (web shell
 *                  only; ignored by CLI).
 *   - `options` - presence flag: open with the export-settings panel expanded
 *                  (web shell only; ignored by CLI). `full` wins if both are set.
 *   - `slot` - saved state slot to load
 *   - `template` - id of a manifest `templates[]` entry to direct-seed the tool
 *                  from on a fresh open, SKIPPING the "New from template" chooser
 *                  (for retired-id launchers, e.g. `?template=carousel`). The
 *                  entry's `values` are read in-process by the shell (never packed
 *                  into the URL). Unknown/absent id falls through to the normal
 *                  fresh-open flow. Web shell only; ignored by the CLI.
 *   - `preset` - id of a preset INSIDE the named template (plans/142: a preset is
 *                  a values overlay on its template's base values, e.g.
 *                  `?template=poster&preset=story`). Only read alongside `template`;
 *                  unknown/absent id applies the template base alone. Web shell
 *                  only; ignored by the CLI.
 *   - `output` - output filename (CLI only)
 *   - `filename` - download filename (web shell)
 *   - `licence` - the licence declared for the export, an id from
 *                  OUTPUT_LICENCE_CHOICES (`licence=CC-BY-4.0`). Written into the
 *                  file's licence metadata; absent means no declaration.
 *   - `_v` - tool version pinning (optional). The `_` PREFIX as a whole is a
 *                  reserved namespace: any param starting with `_` is skipped before
 *                  input matching (and the schema/validator refuse `_`-prefixed
 *                  input ids/urlKeys), so future reserved params minted there can
 *                  never collide with a tool input.
 *   - `_themes` - the theme chosen in each token group, as JSON
 *                  (`_themes={"":"dark"}`), read into `tokenSelection`. One document
 *                  renders in every theme its design system declares (plan 291 W4).
 *   - `_madewith` - the design-system record (plans/319). On by default: an export
 *                  records the design system, published version and colourway that
 *                  drew the export. `_madewith=0`/`off` leaves them out of the file's
 *                  metadata and credential, and the description keeps its plain
 *                  form. Read into `madeWith`.
 *   - `_spots` - how the CMYK formats print a brand's declared spot inks.
 *                  `_spots=process` writes every spot ink as its process build (the
 *                  CMYK it already declares, or the press conversion of its colour),
 *                  so a Print PDF has the four process plates and nothing more. A
 *                  declared finish (foil, emboss, varnish, die) is not an ink and
 *                  keeps its own plate. Absent, or any other value, keeps the spot
 *                  plates. Read into `spots`.
 *   - `_finish` - a finish plate for the Print PDF, worked out from the rendered
 *                  artwork: `<kind>[:<from>[:<threshold>[:<hex>]]]`, for example
 *                  `_finish=foil:dark:50`. The artwork prints unchanged and the
 *                  plate overprints. Absent, or a value that does not read, writes
 *                  no plate. The grammar is in `artwork-finish.ts`. Read into `finish`.
 *   - `_comm` - the communication kind stated by this piece, an opaque id from
 *                  the design system. Kept in share links; absent means no kind.
 *   - `member` - the brand member stated by this piece (plan 391), an id from
 *                  the design system's `members` list. Kept in share links;
 *                  applies the member's theme selection unless the piece states
 *                  another choice for that group.
 *   - `_kit` - the PARTNER KIT this piece carries as a guest (Lolly Work plan 82 M8):
 *                  `<id>@<revision>`, the kit asset's catalog id and the asset version
 *                  attached (`_kit=inst/5b2e@2`). Read into `partnerKit` and written
 *                  into a share link from `partnerKit`, because the kit a piece was made
 *                  with belongs to the piece. The link points at a kit and never carries
 *                  its bytes: a recipient the kit is not served to renders without the
 *                  kit. A value that is not an id and a whole revision reads as absent.
 *   - `_text` - how a vector export writes text (`outline` or `live`), across
 *                  SVG, PDF, PDF (CMYK) and EMF; EPS, DXF and WMF always outline.
 *                  Absent, or any other value, keeps each format's default. The
 *                  CLI forwards this param to the browser tier. Read into `text`.
 *   - `_output` - audience output surface mode (`clean`). Strips shell chrome for
 *                  external displays, OBS browser sources and cast receivers.
 *   - `_bg` - audience output background (`transparent` or strict hex colour).
 *   - `_channel` - safe output sync channel id (`[a-zA-Z0-9._-]{1,64}`) pairing
 *                  an operator surface with a clean receiver.
 *   - `width`/`w`, `height`/`h` - output dimensions (value in `unit`, default px)
 *   - `unit` - physical unit for width/height: px (default), mm, cm, in, pt
 *   - `dpi` - raster resolution for physical units (default 300; px → 96)
 *   - `profile` - colour profile: raster ICC ('srgb'/'none') or, for pdf-cmyk,
 *                  the press condition ('fogra39', 'swop', 'gracol', …)
 *   - `password` - open-password for the STANDARD (40-bit RC4) `pdf` or ZipCrypto
 *                  `zip` lock only (a basic lock, not strong encryption). INBOUND
 *                  only: a link can bring one, and the web shell then takes it out
 *                  of the address. No Lolly surface writes it into a URL. Do not use
 *                  it for confidential material. The Strong (AES-256) tier is NOT a
 *                  URL param: its password is typed at export/open, never serialized.
 *   - `bleed` - bleed amount (dimension string, e.g. `3mm`) for the print
 *                  formats (`pdf`/`pdf-cmyk`/`cmyk-tiff`); ignored otherwise.
 *   - `marks` - print marks for the print formats: a CSV of `crop`, `reg`,
 *                  `bleed`, `bars`, `prov` drawn in the page/image margin.
 *   - `c2pa` - Content Credentials for stampable formats. `c2pa=7|30|90|365`
 *                  turns the credential on with that ephemeral-certificate
 *                  lifetime in days; `c2pa=1` (or empty) turns it on at the
 *                  default (30); `c2pa=off`/`0` forces it off, overriding a
 *                  tool's `render.c2pa` default. With an enrolled identity the
 *                  certificate window was fixed at enrolment and the lifetime
 *                  value is ignored.
 *   - `imprint` - Lolly pixel watermark for raster exports (`png`/`jpg`/`webp`/
 *                  `avif`/`tiff`). On by default, like `c2pa` - an imperceptible,
 *                  on-device DCT spread-spectrum mark that survives metadata
 *                  stripping and recompression (see engine/src/pixel-watermark.ts)
 *                  is embedded unless the link or the tool says otherwise.
 *                  `imprint=0`/`off` turns it off and `1`/`on`/empty turns it on;
 *                  absent follows the tool's `render.imprint` default, which is on
 *                  unless the tool declares `false`. A durable provenance
 *                  signal COMPLEMENTING the C2PA credential, not a hardened one
 *                  (security-through-obscurity; the key is public).
 *   - `durable` - OPT-IN durable Content Credential for raster exports: a neural
 *                  TrustMark-format watermark carrying Lolly's identifier, so the
 *                  "made with Lolly" link survives a metadata strip and a
 *                  TrustMark-aware tool can recover it. Off by default (heavy
 *                  neural encode + a fetched model); `durable=1`/`on` turns it on.
 *                  See plans/28-durable-content-credentials.md.
 *   - `hdr` - OPT-IN HDR raster export for HDR-capable rasters (`png`/`jpg`).
 *                  `hdr=1`/`on`/`pq` encodes the output in Rec.2100 PQ (BT.2020 +
 *                  SMPTE ST 2084) with the brand's primary colours boosted toward
 *                  peak luminance, so white text and brand colours glow on HDR
 *                  displays while dark areas stay dark (see engine/src/hdr.ts). Off
 *                  by default; SDR otherwise.
 *   - `depth` - REQUESTED bits per channel for the export: `8`, `16`, `float`
 *                  or `auto` (the default). A *request*, never a promise: the
 *                  governing rule is DEPTH FOLLOWS PROVENANCE - a consumer emits
 *                  deep bits only where the pipeline actually produced them, so a
 *                  16-bit container over an 8-bit canvas render is padding and must
 *                  not be written. `auto` means "the deepest the provenance chain
 *                  supports", mirroring the gamut rule in docs/color-spaces.md.
 *                  Junk (`depth=32`, `depth=deep`, empty) degrades to `auto`
 *                  rather than erroring - same total-function discipline as
 *                  `cuts`/`unit`. See plans/61-deeprichpixels.md section 10.
 *   - `fps`, `seconds`, `wait`, `codec`, `vq` - VIDEO EXPORT CONTROLS for the
 *                  motion formats (`mp4`/`webm`/`gif`/`apng`/`webp-anim`), the
 *                  URL form of the export panel's Frame rate, Duration, Start
 *                  after, Codec and Quality fields - so a link, the CLI and the
 *                  MCP server can ask for exactly the clip the panel can. `fps` is
 *                  an integer 1..120; `seconds` the clip length (0.5..3600) and,
 *                  when present, a DELIBERATE length (`durationUserSet`) that a
 *                  tool hook must not lengthen to its material; `wait` the settle
 *                  time before the first frame (0..30); `codec` one of `h264`,
 *                  `hevc`, `vp9`, `av1` (WebCodecs strings in VIDEO_CODEC_STRINGS);
 *                  `vq` `smaller`, `balanced` or `best`. Junk degrades to absent
 *                  (the shell's own default), never an error. Named to collide
 *                  with no input id in any pack: `duration` and `quality` ARE
 *                  input ids (3d, flythrough, convert-image), hence `seconds`/`vq`.
 *   - `sampletimes` - explicit, increasing timeline seconds for still export.
 *                  One returns a still; several return a ZIP or paged PDF.
 *   - `cuts` - CONTACT SHEET for a still export (`png`/`jpg`/`webp`/`svg`/`pdf`)
 *                  of a TIMED composition (a stage carrying `data-sequence`).
 *                  An integer, default `1`. `cuts=1` renders the frame at the
 *                  playhead - the WYSIWYG contract, byte-identical to no param at
 *                  all. `cuts=N` (N > 1) samples N stills at equal intervals across
 *                  the sequence: raster/SVG come back as N zipped files
 *                  (`<filename>-01.png` …), `pdf` as ONE document of N pages.
 *                  Sampling is MIDPOINT, not endpoint: `t_i = duration * (i + 0.5) / N`.
 *                  Endpoint sampling (`i/(N-1)`) would put frame 0 at t=0, where an
 *                  `enter` transition is still at alpha 0 (a blank card), and the last
 *                  frame at t=duration, where every clip has ended - so a 6-up sheet
 *                  would waste two frames on blanks. Midpoint puts every sample inside
 *                  a live span. Clamped to 1…64 (CUTS_MAX): a contact sheet is for
 *                  human review, and 64 is already an 8×8 wall - past that the sheet
 *                  is unreadable and the render/zip cost stops being worth it. Any
 *                  junk value (non-numeric, 0, negative, NaN, Infinity, 1e9) falls
 *                  back to 1 rather than erroring. Ignored for non-still formats and
 *                  by the ordinary web export; CLI/MCP refuse unsupported formats.
 *                  A still sampling request needs a timed composition.
 *                  See plans/51-fable-timeline-editing.md section 4.6.
 *   - `lang` - UI/content language as a canonical short code (the full set
 *                  is engine/src/lang.ts's LANGS). Informal
 *                  aliases (`cn`, `jp`) are accepted on parse and normalized to
 *                  the canonical code; unrecognized values parse as null (falls
 *                  back to the profile/localStorage/browser-default chain). A
 *                  `lang` on a shared URL applies for that session only - it is
 *                  never written back to the recipient's saved profile.
 *   - `designv` - the DESIGN-SYSTEM VERSION this render resolves against: a
 *                  published version's slug, or `latest` for the edit head
 *                  (plans/97 section 6a). The top rung of the resolution ladder - it beats
 *                  a tool's `designVersion` manifest pin and the active version,
 *                  and a slug naming nothing this device holds falls through to the
 *                  next rung rather than failing the render. The author's testing
 *                  lever ("check against `latest`, fix, then publish"), which is why
 *                  serializeUrlState never writes it: a share link must not pin its
 *                  recipient to a version of a system that isn't theirs.
 *   - `ds` - the DESIGN SYSTEM this render resolves against: the id of one of
 *                  the systems held on the device (plans/186 section 3.8). Validated
 *                  against the id grammar on parse (engine/src/design-system.ts) and
 *                  null when it is junk; an id naming a system this device does not
 *                  hold falls through to the active one with a warning, rather than
 *                  failing the render. Parse-only, on exactly the `designv` rule
 *                  above: serializeUrlState never writes it, because a link must not
 *                  pin its recipient to a design system that isn't theirs.
 *   - `present` - presence flag (web shell only): open a frame document's frames as
 *                  a fullscreen click-advanced DECK (design presentation mode,
 *                  plan 112). A frame doc opens the presenter; a non-frame TIMED doc
 *                  mounts normally and starts its sequence transport. The CLI
 *                  documents it as a no-op (CLI is URL mode under a different
 *                  transport, and there is no fullscreen to present into).
 *   - `s` - the STATE ADDRESS of a deck: `s=2` is the 1-based position in
 *                  presentation order, anything else (`s=slide1`, a ULID) is a frame
 *                  id, and an `.N` suffix (`s=2.3`) names a build step. With
 *                  `present` it deep-links that slide; without it the editor centres
 *                  that frame on mount. It ALSO filters a STILL export to the one
 *                  named frame (`?s=2&format=png` = a per-slide image link), which is
 *                  why it is carried verbatim in UrlState: `frame-address.ts` resolves
 *                  it against the rendered pages for the web fan-out and the CLI alike.
 *                  Build steps are presenter-only - a still export always shows every
 *                  build.
 *   - `kiosk` - presence flag (web shell only): with `present`, the presenter wraps
 *                  at the ends and a timed document's transport loops, so
 *                  `?present&kiosk` is digital signage. Renamed from the unreserved
 *                  `loop` flag on 2026-08-28 (the last day of the id-break window):
 *                  `loop` is a live input id in several tools (deck-builder, 3d,
 *                  flythrough, digi-ad, lottie-digi-ad), so reserving it would have
 *                  stripped their `?loop=…` value on parse forever, and reading it
 *                  raw was a standing ambiguity if presentation mode ever reached a
 *                  tool with a `loop` input. `kiosk` collides with nothing.
 *   - `z` - a PACKED whole-state token (raw DEFLATE + base64url) that carries
 *                  the entire query for complex tools whose readable form would blow
 *                  past practical URL limits. Expanded back into a plain query by
 *                  `expandQuery` (url-pack.js) at the load boundary, BEFORE this
 *                  parser runs, so parseUrlState never sees a live `z`. Listed here
 *                  only so a stray one is never mistaken for a tool input.
 *   - `zx` - an ENCRYPTED whole-state token: the same packed state, AES-256-GCM
 *                  encrypted under a password-derived key (PBKDF2). The password never
 *                  travels - the recipient types it, and the interactive load boundary
 *                  decrypts client-side (no server). Not expanded by `expandQuery`
 *                  (the headless embed path can't prompt), so parseUrlState only ever
 *                  ignores it. Listed here so a stray one is never a tool input.
 *   - `emoji` - the EMOJI SET this render draws its emoji from: `<id>@<version>`
 *                  (e.g. `community/emoji/twemoji/color-starter@17.0.3`), or the id's
 *                  last two segments (`twemoji/color-starter@17.0.3`) when they name
 *                  one set on the device. The set's checksum is never in the link: the
 *                  host pins it from its own listing, so a link can name a set but can
 *                  never describe its bytes. Unlike `ds` and `designv` this one IS
 *                  written into a share link, because the emoji a document draws are
 *                  part of the document.
 *   - `emojifx` - the brand TREATMENT applied to that artwork: `original`,
 *                  `influence:<bps>` (1 to 9999 basis points toward the nearest brand
 *                  colour), `snap`, `mono` or `duotone`, with an optional
 *                  `,unprotected` suffix that lets the treatment recolour skin tones,
 *                  flags and custom symbols too. The palette comes from the brand in
 *                  force when the link is opened, never from the URL. Written into a
 *                  share link alongside `emoji`.
 *
 * NOTE: this list, the RESERVED set below, and docs/url-mode.md must stay in
 * sync - tests/engine.test.js asserts the RESERVED set against an inline copy.
 *
 * Compact URL encoding (opt-in per tool via tool.json):
 *   - Inputs can declare a short `urlKey` alias (e.g. "textColor" → "tc")
 *   - Block fields can declare a short `urlKey` too
 *   - Color params are stored without the leading `#` (6-char hex)
 *   - Block arrays use a compact tilde-delimited format instead of JSON:
 *       label,value,color~label2,value2,color2~...
 *     Values are encodeURIComponent'd; colors omit the `#` prefix.
 *   - Table inputs are ALWAYS one compact param (not opt-in): the header row
 *     then one tilde segment per data row, cells comma-separated and
 *     encodeURIComponent'd (see encodeTableCompact). JSON accepted on parse.
 *   - Default values are omitted from the URL entirely
 *   Both old long-form and new short-form URLs are accepted on parse.
 *
 * Vector inputs: each field is its own flat param "<inputId>.<fieldId>", e.g.
 *   ?transform.zoom=200&transform.x=30&transform.y=70
 * (one readable value per param; no single-param form).
 */

import { readCommunication, readMember } from './communication-state.ts';
import { parseSampleTimes, validateSampleTimes } from './sequence-samples.ts';
import { parseMotionParams, serializeMotionParams, type MotionBlur, type MotionRange } from './motion-sampling.ts';
import { isUnit } from './units.ts';
import type { Unit } from './units.ts';
import { parseTokenSelection } from './token-selection.ts';
import { isTokenValue, isAlias } from './tokens.ts';
import { isToolUrl } from './tool-url.ts';
import { assetIdForUrl, blocksForUrl, isBakedRef } from './bake.ts';
import { isDesignSystemId } from './design-system.ts';
import { normalizeLang } from './lang.ts';
import type { Lang } from './lang.ts';
import { normalizeTableValue, syntheticInputs } from './inputs.ts';
import type { BlockFieldSpec, InputManifest, InputSpec, InputValue, TableValue } from './inputs.ts';
import type { PrintMarksFlags } from './print-marks.ts';
import type { AssetRef } from './bridge/host-v1.ts';
import type { PartnerKitAttachmentV1 } from '@lolly-tools/core/partner-kit-v1';
import { readPartnerKitAttachment } from './partner-kit-attachment.ts';
import { parseArtworkFinish, serializeArtworkFinish } from './artwork-finish.ts';
import type { ArtworkFinish } from './artwork-finish.ts';
import { isValidOutputChannel, normalizeOutputBg, parseOutputMode, type OutputBg, type OutputMode } from './output-sync.ts';

/** Content Credentials toggle parsed from the `c2pa` param. */
export interface C2paSetting {
  on: boolean;
  days: number | null;
}

/** HDR export tuning (the `hdr` param's optional compact form). `reach`, `lift`,
 *  `richness` are 0–100 author dials; `peakNits` is the white/peak ceiling. See
 *  hdr.ts for how a shell maps reach→knee, lift→boostFloor, richness→richness. */
export interface HdrSettings {
  /** White/peak luminance ceiling, nits (how bright the brightest get). */
  peakNits: number;
  /** 0–100: how far DOWN the lightness range the glow reaches (higher = more colours glow). */
  reach: number;
  /** 0–100: how much dark colours are lifted (0 = darks stay dark for contrast). */
  lift: number;
  /** 0–100: colour-richness/saturation focus of the boost. */
  richness: number;
}

/** Default HDR dials - match the engine's hdrBoostToPQ defaults (knee 0.32–0.55,
 *  boostFloor 0, richness 0.4, peak 1000). `hdr=1` selects these. */
export const HDR_DEFAULTS: HdrSettings = { peakNits: 1000, reach: 45, lift: 0, richness: 40 };

/** Requested export bit depth (the `depth` param). `8`/`16` are bits per channel,
 *  `'float'` is floating-point samples (EXR/`.hdr`/float TIFF), `'auto'` (the
 *  default) means "the deepest the provenance chain supports".
 *
 *  A REQUEST, not a promise. Consumers apply the depth-follows-provenance rule
 *  from plans/61-deeprichpixels.md section 10: never emit bits the pipeline did not
 *  produce - a 16-bit file made from an 8-bit render is padding. */
export type DepthSetting = 8 | 16 | 'float' | 'auto';

/** Accepted `depth` values, in the spelling the param takes. A Map, not an object
 *  literal - a plain-object whitelist answers truthily for inherited keys
 *  (`WHITELIST['constructor']`), and this one is indexed by untrusted URL text. */
const DEPTH_VALUES = new Map<string, DepthSetting>([['8', 8], ['16', 16], ['float', 'float'], ['auto', 'auto']]);

/** Parsed URL state: input values plus the reserved export/render controls. */
/** Codec names the `codec` param accepts, and the WebCodecs strings the web shell's
 *  export panel offers for them (the panel's <select> values, kept in step by test). */
export type VideoCodecName = 'h264' | 'hevc' | 'vp9' | 'av1';
export const VIDEO_CODEC_STRINGS: Readonly<Record<VideoCodecName, string>> = Object.freeze({
  h264: 'avc1.640033',
  hevc: 'hvc1.1.6.L93.B0',
  vp9: 'vp09.00.10.08',
  av1: 'av01.0.08M.08',
});
/** The `vq` param's three stops - the export panel's Quality select. */
export type VideoQuality = 'smaller' | 'balanced' | 'best';
/** The video export controls a URL can carry (see the header). Every field is null
 *  when absent or junk, so a consumer applies its own default per field. */
export interface VideoUrlSettings {
  fps: number | null;
  seconds: number | null;
  wait: number | null;
  codec: VideoCodecName | null;
  quality: VideoQuality | null;
}
const VIDEO_CODEC_ALIASES: Readonly<Record<string, VideoCodecName>> = Object.freeze({
  h264: 'h264', avc: 'h264', avc1: 'h264', 'h.264': 'h264',
  hevc: 'hevc', h265: 'hevc', 'h.265': 'hevc', hvc1: 'hevc',
  vp9: 'vp9', vp09: 'vp9',
  av1: 'av1', av01: 'av1',
});
function numberIn(raw: string | null, min: number, max: number, integer = false): number | null {
  if (raw == null || raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return integer ? Math.round(n) : n;
}
/** Parse the five video params. Total: junk reads as absent, never throws. */
export function parseVideoParams(params: URLSearchParams): VideoUrlSettings {
  const codecRaw = (params.get('codec') ?? '').trim().toLowerCase();
  const vqRaw = (params.get('vq') ?? '').trim().toLowerCase();
  return {
    fps: numberIn(params.get('fps'), 1, 120, true),
    seconds: numberIn(params.get('seconds'), 0.5, 3600),
    wait: numberIn(params.get('wait'), 0, 30),
    codec: VIDEO_CODEC_ALIASES[codecRaw] ?? null,
    quality: vqRaw === 'smaller' || vqRaw === 'balanced' || vqRaw === 'best' ? vqRaw : null,
  };
}
/** True when any of the five video params was given (so a consumer can skip the whole block). */
export function hasVideoParams(v: VideoUrlSettings | null | undefined): boolean {
  return !!v && (v.fps != null || v.seconds != null || v.wait != null || v.codec != null || v.quality != null);
}

export interface UrlState {
  values: Record<string, InputValue>;
  format: string | null;
  export: boolean;
  copy: boolean;
  slot: string | null;
  filename: string | null;
  version: string | null;
  width: number | null;
  height: number | null;
  unit: Unit | null;
  dpi: number | null;
  profile: string | null;
  password: string | null;
  bleed: string | null;
  marks: PrintMarksFlags | null;
  c2pa: C2paSetting | null;
  /** Pixel-watermark setting (the `imprint` param). null ⇒ absent - the caller
   *  applies the tool's default (`imprintDefaultOn`, on unless the tool says
   *  otherwise); false ⇒ explicit `imprint=0` opt-out; true ⇒ explicit opt-in,
   *  which a tool that starts without the mark needs. */
  imprint: boolean | null;
  /** Durable Content Credential toggle (the `durable` param) - an opt-in neural
   *  TrustMark-format watermark carrying Lolly's id (raster only). Off by default,
   *  so unlike `imprint` there is no null/absent distinction: true only for an
   *  explicit `durable=1`/`on`. See the header + plans/28-durable-content-credentials.md. */
  durable: boolean;
  /** Generator-metadata toggle (the `meta` param), default-on like `imprint`: whether a
   *  generated export carries its source-attribution generator field (EPS %%Creator, DXF
   *  999 comment, EXR/Radiance software, PDF Producer). `null` ⇒ absent (default on);
   *  `false` ⇒ explicit `meta=off` (a metadata-stripped export). Not about the user's own
   *  files - those go through the transform path, which never adds metadata. */
  metadata: boolean | null;
  /** OPT-IN HDR raster export (the `hdr` param). An HdrSettings object ⇒ Rec.2100
   *  PQ encoding with brand-colour luminance boost (raster only), carrying the
   *  author's tuning dials; null ⇒ absent/off ⇒ SDR. `hdr=1` ⇒ HDR_DEFAULTS. */
  hdr: HdrSettings | null;
  /** Video export controls (`fps`/`seconds`/`wait`/`codec`/`vq`) for the motion
   *  formats; every field null when absent. See VideoUrlSettings and the header. */
  video: VideoUrlSettings;
  /** REQUESTED export bit depth (the `depth` param). Always one of 8 / 16 /
   *  'float' / 'auto'; absent or unrecognized ⇒ 'auto' (the default), so there is
   *  no null case to handle. Consumers must apply depth-follows-provenance - see
   *  DepthSetting and the header. */
  depth: DepthSetting;
  /** Contact-sheet frame count for a still export of a timed composition (the
   *  `cuts` param). Always a whole number in 1…CUTS_MAX; 1 (the default) means the
   *  single playhead frame - the WYSIWYG contract. See the header for the midpoint
   *  sampling rule. */
  cuts: number;
  /** Exact authored timeline seconds for still export, from `sampletimes`. */
  sampleTimes?: number[];
  motionBlur?: MotionBlur;
  sequenceRange?: MotionRange;
  /** UI/content language (the `lang` param), alias-normalized. null ⇒ absent or
   *  unrecognized - caller falls back to profile/localStorage/browser default. */
  lang: Lang | null;
  /** Design-system version override (the `designv` param): a published version's
   *  slug, `latest` for the edit head, or null when absent. Carried verbatim - the
   *  ladder in engine/src/design-version.ts decides what it resolves to, since only
   *  the caller knows which versions this device holds. See the header. */
  designVersion: string | null;
  tokenSelection?: Record<string, string>;
  /** Design-system override (the `ds` param): the id of a design system on the device,
   *  or null when absent or when the value fails the id grammar. Which systems this
   *  device holds is not something url-mode can know, so an unknown id is the caller's
   *  fall-through to the active one. See the header. */
  designSystem: string | null;
  /** The `s` STATE ADDRESS of a multi-frame document (plan 112): `2` (1-based position in
   *  presentation order), a frame id (`slide1`, a ULID), or either with an `.N` build-step
   *  suffix. Carried VERBATIM - what it resolves to is a question about the pages a render
   *  actually produced, which only the caller has; `engine/src/frame-address.ts` turns it
   *  into a page selection for the still-export filter (web fan-out + CLI, same code).
   *  null ⇒ absent ⇒ every page exports, the unchanged default. */
  slide: string | null;
  /** The emoji set this render draws from (the `emoji` param), verbatim: `<id>@<version>`
   *  or the short `<family>/<style>@<version>` form. Which sets a device holds is not
   *  something url-mode can know, so `parseEmojiParams` (engine/src/emoji-style.ts)
   *  turns it into a pinned style against the host's own listing. null ⇒ absent. */
  emoji: string | null;
  /** The brand treatment for that artwork (the `emojifx` param), verbatim: `original`,
   *  `influence:<bps>`, `snap`, `mono` or `duotone`, with an optional `,unprotected`
   *  suffix. Resolved against the brand's palette by `parseEmojiParams`, which is the
   *  only place that knows the colours. null ⇒ absent. */
  emojiFx: string | null;
  emojiStyle?: string | null;
  /** The declared export licence (the `licence` param), verbatim; the runtime
   *  keeps it only when it names a known choice. null ⇒ absent. */
  licence?: string | null;
  /** The design-system record toggle (the `_madewith` param, plans/319). Default-on:
   *  null ⇒ absent (record), false ⇒ an explicit `_madewith=0`/`off`, true ⇒ an
   *  explicit on. */
  madeWith?: boolean | null;
  /** How the CMYK formats print declared spot inks (the `_spots` param). `process`
   *  writes each ink as its process build; null ⇒ absent or any other value, which
   *  keeps the named spot plates. */
  spots?: SpotsSetting | null;
  /** A finish plate for the Print PDF, worked out from the artwork (the `_finish`
   *  param). null ⇒ absent or unreadable, which writes no plate. */
  finish?: ArtworkFinish | null;
  /** The partner kit attached (the `_kit` param): the kit asset's id and the revision.
   *  null ⇒ absent or unreadable. Which kits a caller is served is not something
   *  url-mode can know, so a kit it is not served is the caller's to leave out. */
  partnerKit?: PartnerKitAttachmentV1 | null;
  /** The communication kind stated by this piece (`_comm`). */
  communication?: string | null;
  /** The brand member stated by this piece (`member`, plan 391). */
  member?: string | null;
  /** How a vector export writes text (the `_text` param): `outline` or `live`.
   *  null ⇒ absent or any other value, which keeps each format's default. */
  text?: TextSetting | null;
  /** Audience output mode (`_output=clean`) for clean display and stream surfaces. */
  outputMode?: OutputMode | null;
  /** Audience output background (`_bg=transparent` or strict hex colour). */
  outputBg?: OutputBg | null;
  /** Audience output state-sync channel id (`_channel=<id>`). */
  outputChannel?: string | null;
}

/** The slice of an input model item serializeUrlState reads. */
export interface UrlSerializableInput {
  id: string;
  type: string;
  value?: InputValue;
  default?: unknown;
  required?: boolean;
  fields?: BlockFieldSpec[];
  restoreTokenRef?: string;
}

/** Reserved-control overrides folded into a serialised URL. */
export interface SerializeUrlOpts {
  format?: string | null;
  export?: boolean;
  slot?: string | null;
  width?: number | null;
  height?: number | null;
  unit?: string | null;
  dpi?: number | null;
  profile?: string | null;
  password?: string | null;
  bleed?: string | null;
  /** CSV of mark names, as documented for the `marks` param. */
  marks?: string | null;
  /** false = force off; truthy = on (lifetime from c2paDays, else default). */
  c2pa?: boolean;
  c2paDays?: number | null;
  /** Lolly pixel watermark for raster exports. Written only when it differs from
   *  the tool's own default (`imprintDefault`): `imprint=0` leaves the mark out of a
   *  tool that starts with it, `imprint=1` asks for it on a tool that starts
   *  without. undefined ⇒ nobody said, so the param is omitted. */
  imprint?: boolean;
  /** What this tool does when a link says nothing about the Imprint: pass
   *  `imprintDefaultOn(manifest)`. Omitted ⇒ true, the answer for a tool that
   *  declares nothing. */
  imprintDefault?: boolean;
  /** Generator-metadata toggle (the `meta` param). Default-on like `imprint`:
   *  false ⇒ `meta=off` (strip the source field); true/undefined ⇒ omitted. */
  metadata?: boolean;
  /** Durable Content Credential (the `durable` param). Opt-in, off by default -
   *  serialised as `durable=1` only when true; omitted otherwise. */
  durable?: boolean;
  /** HDR raster export (the `hdr` param). Truthy serialised as `hdr=1`; omitted
   *  otherwise - opt-in, off by default. */
  hdr?: string | null;
  /** Video export controls (the `fps`/`seconds`/`wait`/`codec`/`vq` params). Each is
   *  written only when given, so an ordinary link carries none of them. */
  fps?: number | null;
  seconds?: number | null;
  wait?: number | null;
  codec?: VideoCodecName | string | null;
  vq?: VideoQuality | string | null;
  /** Requested export bit depth (the `depth` param). Written only for a real
   *  request - 'auto' (the default) and anything unrecognized write nothing, so a
   *  plain link stays clean. */
  depth?: DepthSetting | string | number | null;
  /** Contact-sheet frame count (the `cuts` param). Clamped like the parser; only
   *  a value > 1 writes the param - 1 is the default and would be link noise. */
  cuts?: number | null;
  sampleTimes?: readonly number[];
  motionBlur?: MotionBlur;
  sequenceRange?: MotionRange;
  /** UI/content language to stamp on a share link (see `lang` in the header
   *  comment). Omitted for English - the implicit default. */
  lang?: string | null;
  /** The emoji set (`emoji`) and its brand treatment (`emojifx`), as written by
   *  `emojiParams` in engine/src/emoji-style.ts. Both travel in a share link: the
   *  emoji a document draws belong to the document, not to the device. */
  emoji?: string | null;
  emojiFx?: string | null;
  emojiStyle?: string | null;
  /** The declared export licence (the `licence` param), written when set. */
  licence?: string | null;
  /** The design-system record (the `_madewith` param). Default-on like `imprint`:
   *  false ⇒ `_madewith=0`; true/undefined ⇒ omitted. */
  madeWith?: boolean;
  /** How the CMYK formats print spot inks (the `_spots` param). Only `process`
   *  writes the param; anything else keeps the default and writes nothing. */
  spots?: SpotsSetting | string | null;
  /** A finish plate for the Print PDF (the `_finish` param), written when it reads
   *  as a finish. A string is parsed first, so a bad one writes nothing. */
  finish?: ArtworkFinish | string | null;
  /** The partner kit attached (the `_kit` param), written when it reads as an attachment. */
  partnerKit?: PartnerKitAttachmentV1 | null;
  /** The communication kind stated by this piece (`_comm`). */
  communication?: string | null;
  /** The brand member stated by this piece (`member`, plan 391). */
  member?: string | null;
  /** Keep device-local `user/…` asset ids in the serialised state (plan 171).
   *  Default FALSE - the engine-enforced product contract is that a device-local
   *  id never leaves the device (docs/url-mode.md), so a top-level `user/` asset
   *  is omitted and a `user/` block sub-field is blanked. The web address bar
   *  passes true: on the SAME device a refresh/bookmark resolves them fine. */
  keepUserIds?: boolean;
  /** Carry a top-level baked asset (a local file loaded into memory) as its own `data:`
   *  URL instead of degrading it to a link-safe id. ONLY for a handoff to a renderer on
   *  this same machine (the CLI's browser tier): a shared link must never inline bytes,
   *  so every other caller leaves this off and a baked ref degrades as before. */
  inlineBakedAssets?: boolean;
  tokenSelection?: Record<string, string>;
}

// Param names that are NOT tool inputs (export/render controls). Exported so the
// engine contract test can assert it stays in lock-step with the documented list
// (the header comment above + docs/url-mode.md) and nothing drifts silently.
export const RESERVED = new Set(['open', 'format', 'export', 'copy', 'slot', 'output', 'filename', '_v', 'width', 'height', 'w', 'h', 'unit', 'dpi', 'profile', 'password', 'bleed', 'marks', 'c2pa', 'imprint', 'durable', 'meta', 'hdr', 'depth', 'cuts', 'sampletimes', 'motionblur', 'seqrange', 'lang', 'designv', 'ds', 'full', 'iframe', 'options', 'nostage', 'template', 'preset', 'present', 's', 'kiosk', 'z', 'zx', 'fps', 'seconds', 'wait', 'codec', 'vq', 'emoji', 'emojifx', 'emojistyle', 'licence', '_themes', '_madewith', '_spots', '_finish', '_text', '_kit', '_comm', 'member', '_output', '_bg', '_channel']);
// NOTE on the presentation-mode kiosk flag: it was the unreserved `loop` until
// 2026-08-28 (plan 171 executed the rename inside the id-break window). `loop` is a
// live *input* id in several tools (deck-builder, 3d, flythrough, digi-ad,
// lottie-digi-ad - a GIF-playback / animation control), so reserving IT would strip
// their `?loop=…` value on parse; reading it raw was a standing ambiguity instead.
// `kiosk` collides with no input id or urlKey in any profile (checked at the rename,
// and validate-catalog now rejects new collisions with RESERVED outright).
//
// The `_` PREFIX IS RESERVED FOREVER (plan 171, same window): parseUrlState skips
// any param whose name starts with '_' before input matching, the schema/validator
// refuse `_`-prefixed input ids and urlKeys, and future reserved params must be
// minted from that namespace (`_v` is the founding member) so they can never
// collide with a shipped tool's input the way `loop` did.
//
// The `pkg.` PREFIX is a second reserved namespace (plan 197), kept for Linux-package
// metadata (pkg.name, pkg.version, pkg.dest, …) beside the rpm and tar.gz formats. No
// link carries it yet: the export panel passes ExportOpts.pkg and `lolly pack` takes
// flags. parseUrlState skips it, and an input id or urlKey cannot hold a dot anyway.

/** The one value of the `_spots` param that does anything: print spot inks in process. */
export type SpotsSetting = 'process';

/**
 * Read the `_spots` param. Only `process` (any case, trimmed) turns the choice on;
 * absence and every other value keep the default, the named spot plates. Opt-in by
 * construction, so a typo can never quietly flatten a brand's inks.
 */
export function parseSpots(raw: string | null | undefined): SpotsSetting | null {
  return typeof raw === 'string' && raw.trim().toLowerCase() === 'process' ? 'process' : null;
}

export { readPartnerKitAttachment };

/** Read the `_kit` param, `<id>@<revision>`. Null when absent or when either half does not read. */
export function parsePartnerKitParam(raw: string | null | undefined): PartnerKitAttachmentV1 | null {
  if (typeof raw !== 'string') return null;
  const at = raw.lastIndexOf('@');
  if (at <= 0) return null;
  const digits = raw.slice(at + 1);
  if (!/^[1-9][0-9]{0,6}$/.test(digits)) return null;
  return readPartnerKitAttachment({ id: raw.slice(0, at), revision: Number(digits) });
}

/** Write the `_kit` param's value, or null when the attachment does not read. */
export function formatPartnerKitParam(attachment: unknown): string | null {
  const att = readPartnerKitAttachment(attachment);
  return att ? `${att.id}@${att.revision}` : null;
}

/** Text mode values for the `_text` param. */
export type TextSetting = 'outline' | 'live';

/**
 * Read the `_text` param (`outline` or `live`, any case, trimmed).
 * Absence and any other value return null (the format default).
 */
export function parseTextSetting(raw: string | null | undefined): TextSetting | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return v === 'outline' || v === 'live' ? v : null;
}

// Parse the `marks` param (csv: crop,reg,bleed,bars,prov) into a print-mark
// toggle map. Returns null when absent so callers fall back to their own defaults.
function parseMarks(raw: string | null): PrintMarksFlags | null {
  if (raw == null) return null;
  const set = new Set(String(raw).split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
  return {
    crop:         set.has('crop'),
    registration: set.has('reg') || set.has('registration'),
    bleed:        set.has('bleed'),
    colorBars:    set.has('bars') || set.has('colorbars'),
    provenance:   set.has('prov') || set.has('provenance'),
  };
}

// Parse the `c2pa` param. Returns null when absent so callers fall back to the
// tool's render.c2pa default; else { on, days } where days is a valid lifetime
// pick (7/30/90/365) or null for "on at the default".
function parseC2pa(raw: string | null): C2paSetting | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === 'off' || v === '0' || v === 'false' || v === 'no') return { on: false, days: null };
  const n = Number(v);
  return { on: true, days: [7, 30, 90, 365].includes(n) ? n : null };
}

// Parse the `imprint` param (pixel-watermark opt-in/out). null when absent -
// the caller applies the tool's default (imprintDefaultOn); false for an explicit
// `imprint=0`/`off`; true for on. Empty value (`?imprint`) reads as on.
function parseImprint(raw: string | null): boolean | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === 'off' || v === '0' || v === 'false' || v === 'no') return false;
  return true;
}

// The `meta` param - default-on like `imprint`: absent ⇒ null (keep generator metadata),
// an explicit opt-out (`meta=off`/`0`/`false`/`no`) ⇒ false (strip the source field).
function parseMeta(raw: string | null): boolean | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === 'off' || v === '0' || v === 'false' || v === 'no') return false;
  return true;
}

// Parse the opt-in `durable` param (durable TrustMark credential). Off unless the
// value is affirmative - `durable=1`/`on`/empty ⇒ true; absent/`0`/`off` ⇒ false.
function parseDurable(raw: string | null): boolean {
  if (raw == null) return false;
  const v = String(raw).trim().toLowerCase();
  return !(v === 'off' || v === '0' || v === 'false' || v === 'no');
}

// Parse the opt-in `hdr` param (HDR raster export). Off unless affirmative.
// `hdr=1`/`on`/`pq`/empty ⇒ HDR_DEFAULTS; `hdr=0`/`off`/absent ⇒ null (SDR).
// Tuned form: `hdr=<peakNits>-<reach>-<lift>-<richness>` (e.g. `1600-60-0-50`),
// each an integer; missing/invalid fields fall back to the default dial.
function parseHdr(raw: string | null): HdrSettings | null {
  if (raw == null) return null;
  const v = String(raw).trim().toLowerCase();
  if (v === 'off' || v === '0' || v === 'false' || v === 'no') return null;
  if (v === '' || v === '1' || v === 'on' || v === 'pq' || v === 'true') return { ...HDR_DEFAULTS };
  const p = v.split('-').map(Number);
  const dial = (n: number | undefined, lo: number, hi: number, def: number): number =>
    n != null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : def;
  return {
    peakNits: dial(p[0], 100, 10000, HDR_DEFAULTS.peakNits),
    reach:    dial(p[1], 0, 100, HDR_DEFAULTS.reach),
    lift:     dial(p[2], 0, 100, HDR_DEFAULTS.lift),
    richness: dial(p[3], 0, 100, HDR_DEFAULTS.richness),
  };
}

// Parse the `depth` param (requested bits per channel for the export). Total
// function over user input, like parseCuts: absent, empty, or anything outside
// 8/16/float/auto - '32', 'deep', 'constructor', 'NaN' - degrades to 'auto', the
// default, rather than throwing or inventing a depth. Deliberately silent (the
// engine has no logger and every other reserved param degrades quietly); the
// contract is that 'auto' always renders, at whatever depth provenance allows.
function parseDepth(raw: string | null): DepthSetting {
  if (raw == null) return 'auto';
  return DEPTH_VALUES.get(String(raw).trim().toLowerCase()) ?? 'auto';
}

/** Serialise HDR dials to the compact `hdr` value: `1` when all-default (a clean
 *  link), else `<peakNits>-<reach>-<lift>-<richness>`. */
export function serializeHdr(s: HdrSettings): string {
  const d = HDR_DEFAULTS;
  if (s.peakNits === d.peakNits && s.reach === d.reach && s.lift === d.lift && s.richness === d.richness) return '1';
  return `${s.peakNits}-${s.reach}-${s.lift}-${s.richness}`;
}

/** Ceiling for `cuts`. A contact sheet exists to be *looked at* - 64 is already an
 *  8×8 wall of thumbnails, past which a reviewer reads nothing and the cost (64
 *  full renders, 64 zip members or PDF pages) stops paying for itself. Also a cheap
 *  guard: a hostile `?cuts=1e9` link can never ask a shell for a billion renders. */
export const CUTS_MAX = 64;

/** Sample time for cut `i` of `n`, in the same units as `durationMs`. MIDPOINT
 *  sampling - `duration * (i + 0.5) / n` - never endpoint. At t=0 an `enter`
 *  transition is still at alpha 0 (a blank card) and at t=duration every clip has
 *  ended, so endpoint sampling would spend two of six frames on blanks; the midpoint
 *  of each equal slice always lands inside a live span. */
export function cutTime(durationMs: number, i: number, n: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || !(n >= 1)) return 0;
  return durationMs * (i + 0.5) / n;
}

// Parse the `cuts` param (contact-sheet frame count for a still export). Total
// function over user input: anything that isn't a finite number ≥ 1 - empty,
// non-numeric, 0, negative, NaN, Infinity, '1.5' → 1 (a fractional value truncates)
// - degrades to 1, the playhead-frame default. Above CUTS_MAX it clamps rather than
// falling back, because "too many" is a legible intent, not junk. Never throws.
function parseCuts(raw: string | null): number {
  if (raw == null) return 1;
  const n = Number(String(raw).trim());
  if (!Number.isFinite(n)) return 1;
  const i = Math.trunc(n);
  if (i < 1) return 1;
  return Math.min(i, CUTS_MAX);
}

/**
 * Parse URL params into an input-state object the runtime can apply.
 * Returns { values, format, export, copy, slot, version, width, height }.
 *
 * Accepts both legacy long-form param names and short urlKey aliases.
 * Accepts both JSON and compact tilde-delimited block arrays.
 */
export function parseUrlState(searchParams: string | URLSearchParams, manifest: InputManifest): UrlState {
  const params = new URLSearchParams(searchParams);
  const values: Record<string, InputValue> = {};

  // Build lookup keyed by both id and urlKey so either form works in URLs.
  const inputsByKey: Record<string, InputSpec> = {};
  // Vector sub-fields are flat params named "<inputId>.<fieldId>" (e.g.
  // transform.zoom=200) - legible and one value per param.
  const vectorFieldByKey: Record<string, { input: InputSpec; field: BlockFieldSpec }> = {};
  // Declared inputs PLUS the synthesised ones (transparentBg / convertPaths) - otherwise a
  // URL/CLI param for a synthesised input is silently dropped (it's absent from
  // manifest.inputs), so ?transparentBg=true never reaches the render. Same source of truth
  // as buildInputModel.
  for (const i of [...(manifest.inputs ?? []), ...syntheticInputs(manifest)]) {
    inputsByKey[i.id] = i;
    if (i.urlKey) inputsByKey[i.urlKey] = i;
    if (i.type === 'vector') {
      for (const f of i.fields ?? []) {
        vectorFieldByKey[`${i.id}.${f.id}`] = { input: i, field: f };
        if (i.urlKey) vectorFieldByKey[`${i.urlKey}.${f.id}`] = { input: i, field: f };
      }
    }
  }

  for (const [key, raw] of params.entries()) {
    if (RESERVED.has(key)) continue;
    // The `_` prefix is a reserved namespace (see the RESERVED note): a key minted
    // there in a future engine must read as an unknown control on an old one, never
    // as a tool input - and no input may claim such a name (validator-enforced).
    if (key.startsWith('_')) continue;
    // The `pkg.` prefix is a reserved namespace too (plan 197), kept for Linux-package
    // metadata (pkg.name, pkg.version, …). Nothing reads it from a link yet, and it is
    // never a tool input: the schema's id and urlKey patterns admit no dot.
    if (key.startsWith('pkg.')) continue;
    const vec = vectorFieldByKey[key];
    if (vec) {
      const n = Number(raw);
      if (raw !== '' && !Number.isNaN(n)) ((values[vec.input.id] ??= {}) as Record<string, number>)[vec.field.id] = n;
      continue;
    }
    const input = inputsByKey[key];
    if (!input) continue;
    // A `multiple` file input collects every repeated occurrence (CLI transport:
    // --source=a.pdf --source=b.mp4) into an array of unresolved path refs; the
    // CLI loads each one's bytes before createRuntime.
    if (input.type === 'file' && input.multiple) {
      const ref = coerceFromString(input, raw);
      if (ref) ((values[input.id] ??= []) as InputValue[]).push(ref);
      continue;
    }
    values[input.id] = coerceFromString(input, raw);
  }

  // Typed links use an explicit reserved key so literal text such as "{title}"
  // stays text. A scalar companion lets older hosts render the cached value.
  let referenceCount = 0;
  for (const [key, raw] of params.entries()) {
    const restore = key.startsWith('_restore.');
    if (!restore && !key.startsWith('_ref.')) continue;
    const inputKey = key.slice(restore ? 9 : 5);
    if (!Object.hasOwn(inputsByKey, inputKey)) continue;
    const input = inputsByKey[inputKey]!;
    if (!['color', 'number', 'text', 'longtext', 'select'].includes(input.type)) continue;
    if (++referenceCount > 128 || raw.length > 1024 || !isAlias(raw)) throw new Error('Invalid or oversized token reference in URL.');
    if (restore) {
      values.__tokenLinks ??= {};
      (values.__tokenLinks as Record<string, string>)[input.id] = raw;
      continue;
    }
    const cached = values[input.id];
    values[input.id] = { ref: raw, ...(typeof cached === 'string' || (typeof cached === 'number' && Number.isFinite(cached)) ? { value: cached } : {}) };
  }

  const rawW = params.get('width') ?? params.get('w');
  const rawH = params.get('height') ?? params.get('h');
  const rawUnit = (params.get('unit') || '').toLowerCase();
  const rawDpi = params.get('dpi');

  return {
    values,
    format:   params.get('format') || null,
    export:   params.has('export'),
    copy:     params.has('copy'),
    slot:     params.get('slot') || null,
    filename: params.get('filename') || null,
    version:  params.get('_v') || null,
    width:    rawW != null ? (Number(rawW) || null) : null,
    height:   rawH != null ? (Number(rawH) || null) : null,
    // Physical unit for width/height (default px) and the raster DPI for it.
    unit:     isUnit(rawUnit) ? rawUnit : null,
    dpi:      rawDpi != null ? (Number(rawDpi) || null) : null,
    // Colour profile / CMYK press condition for the export (see color.js).
    profile:  params.get('profile') || null,
    // Open-password for the standard `pdf` export (basic lock; clear-text by design).
    password: params.get('password') || null,
    // Print prep for pdf / pdf-cmyk: bleed amount (dimension string) and which
    // crop / registration / bleed / colour-bar marks to draw (see print-marks.js).
    bleed:    params.get('bleed') || null,
    marks:    parseMarks(params.get('marks')),
    // Content Credentials on/off + ephemeral-cert lifetime (see header).
    c2pa:     parseC2pa(params.get('c2pa')),
    // Pixel-watermark opt-in for raster exports (see header).
    imprint:  parseImprint(params.get('imprint')),
    metadata: parseMeta(params.get('meta')),
    // Opt-in durable Content Credential for raster exports (see header).
    durable:  parseDurable(params.get('durable')),
    // Opt-in HDR raster export (see header). null ⇒ SDR.
    hdr:      parseHdr(params.get('hdr')),
    video:    parseVideoParams(params),
    // Requested export bit depth (see header). Always 8/16/'float'/'auto'; junk
    // and absence both read as 'auto'. Depth follows provenance at the consumer.
    depth:    parseDepth(params.get('depth')),
    // Contact-sheet frame count for a still export of a timed composition (see
    // header). Always 1…CUTS_MAX; 1 ⇒ the single playhead frame.
    cuts:     parseCuts(params.get('cuts')),
    ...(params.has('sampletimes') ? { sampleTimes: parseSampleTimes(params.get('sampletimes')) } : {}),
    ...parseMotionParams(params),
    // UI/content language, alias-normalized (see header). null ⇒ absent/unrecognized.
    lang:     normalizeLang(params.get('lang')),
    // Design-system version override (see header). Verbatim, never validated here:
    // whether a slug names a real version is a question about the device's ledger.
    designVersion: params.get('designv') || null,
    tokenSelection: parseTokenSelection(params.get('_themes')),
    // Design-system override (see header). Validated against the id grammar, not the
    // device: a junk value reads as absent, and an id for a system the device lacks is
    // the caller's fall-through.
    designSystem: isDesignSystemId(params.get('ds')) ? params.get('ds') : null,
    // The deck state address (see header). Verbatim: frame-address.ts resolves it against
    // the pages a render produced, which is the only place that knows what exists.
    slide: params.get('s') || null,
    // The emoji set and its brand treatment (see header). Verbatim: parseEmojiParams
    // pins them against the sets the host actually holds and the brand's palette.
    emoji: params.get('emoji') || null,
    emojiFx: params.get('emojifx') || null,
    emojiStyle: params.get('emojistyle') || null,
    licence: params.get('licence') || null,
    // The design-system record (see header). Default-on, so only an explicit
    // opt-out reads as false; absent stays null.
    madeWith: parseMeta(params.get('_madewith')),
    // How the CMYK formats print spot inks (see header). Opt-in: only `process` counts.
    spots: parseSpots(params.get('_spots')),
    // A finish plate from the artwork (see header). Opt-in: an unreadable value is no finish.
    finish: parseArtworkFinish(params.get('_finish')),
    // The partner kit attached (see header). An id and a whole revision, else absent.
    partnerKit: parsePartnerKitParam(params.get('_kit')),
    communication: readCommunication(params.get('_comm')),
    member: readMember(params.get('member')),
    // How an EMF export writes text (see header). Opt-in: only `outline` counts.
    text: parseTextSetting(params.get('_text')),
    outputMode: parseOutputMode(params.get('_output')),
    outputBg: normalizeOutputBg(params.get('_bg')),
    outputChannel: isValidOutputChannel(params.get('_channel')) ? params.get('_channel') : null,
  };
}

/**
 * Build a URL-encoded param string from current input values.
 * AssetRef values are serialised by id so the URL stays short and shareable.
 */
export function serializeUrlState(model: UrlSerializableInput[], opts: SerializeUrlOpts = {}): string {
  const params = new URLSearchParams();
  for (const input of model) {
    if (!isTokenValue(input.value) && isAlias(input.restoreTokenRef)) params.set(`_restore.${input.id}`, input.restoreTokenRef);
    if (input.value === undefined || (input.value === null && input.type !== 'asset')) continue;
    if (input.type === 'asset' && input.value === null) { params.set(input.id, ''); continue; }
    // A picked file is binary user content - it has no shareable URL form (its
    // bytes live only in memory on this device). Never serialise it.
    if (input.type === 'file') continue;
    if (
      input.type === 'longtext'
      && input.default
      && typeof input.default === 'object'
      && !Array.isArray(input.default)
      && input.value
      && typeof input.value === 'object'
      && !Array.isArray(input.value)
      && Object.keys(input.value as Record<string, unknown>).length === 0
      && Object.keys(input.default as Record<string, unknown>).length === 0
    ) {
      continue;
    }
    if (input.type !== 'color' && ['number', 'text', 'longtext', 'select'].includes(input.type) && isTokenValue(input.value)) {
      params.set(`_ref.${input.id}`, input.value.ref);
      if (typeof input.value.value === 'string' || (typeof input.value.value === 'number' && Number.isFinite(input.value.value))) {
        params.set(input.id, coerceToString(input, input.value.value, opts.keepUserIds === true));
      }
      continue;
    }
    if (input.type === 'vector') {
      // One flat param per field: "<inputId>.<fieldId>=<value>".
      const v = input.value;
      if (v && typeof v === 'object') {
        const vo = v as Record<string, InputValue | undefined>;
        for (const f of input.fields ?? []) {
          if (vo[f.id] !== undefined && vo[f.id] !== null) params.set(`${input.id}.${f.id}`, String(vo[f.id]));
        }
      }
      continue;
    }
    if (opts.inlineBakedAssets && input.type === 'asset' && input.value && typeof input.value === 'object'
      && isBakedRef(input.value as AssetRef) && String((input.value as AssetRef).url ?? '').startsWith('data:')) {
      params.set(input.id, String((input.value as AssetRef).url));
      continue;
    }
    const str = coerceToString(input, input.value, opts.keepUserIds === true, opts.inlineBakedAssets === true);
    // A device-local `user/…` asset id never leaves the device (plan 171 made this
    // an engine guarantee, not a web-shell courtesy): omit the param entirely so
    // the recipient's tool falls back to its default instead of a dead ref.
    if (input.type === 'asset' && opts.keepUserIds !== true && str.startsWith('user/')) continue;
    params.set(input.id, str);
  }
  if (opts.tokenSelection) params.set('_themes', JSON.stringify(opts.tokenSelection));
  if (opts.format) params.set('format', opts.format);
  if (opts.export) params.set('export', '');
  if (opts.slot)   params.set('slot',   opts.slot);
  if (opts.width)  params.set('w', String(opts.width));
  if (opts.height) params.set('h', String(opts.height));
  if (opts.unit && opts.unit !== 'px') params.set('unit', opts.unit);
  if (opts.dpi)    params.set('dpi', String(opts.dpi));
  if (opts.profile) params.set('profile', opts.profile);
  if (opts.password) params.set('password', opts.password);
  if (opts.bleed) params.set('bleed', opts.bleed);
  if (opts.marks) params.set('marks', opts.marks);
  if (opts.c2pa === false) params.set('c2pa', 'off');
  else if (opts.c2pa) params.set('c2pa', [7, 30, 90, 365].includes(Number(opts.c2paDays)) ? String(opts.c2paDays) : '1');
  // A link states only what differs from the tool's own default. The mark is on unless
  // the tool declares `render.imprint: false`, so for most tools that is the opt-out, and
  // `imprint=1` would just be noise. A tool that starts without the mark is the reverse.
  if (typeof opts.imprint === 'boolean' && opts.imprint !== (opts.imprintDefault ?? true)) {
    params.set('imprint', opts.imprint ? '1' : '0');
  }
  // Default-on like imprint: only an explicit strip writes the param.
  if (opts.metadata === false) params.set('meta', 'off');
  // Default-on as well: only leaving the design-system record out travels.
  if (opts.madeWith === false) params.set('_madewith', '0');
  // Opt-in, off by default: only the request to print spot inks in process travels.
  if (parseSpots(opts.spots ?? null)) params.set('_spots', 'process');
  // Opt-in as well: a finish travels in its shortest form, and no finish writes nothing.
  const finish = serializeArtworkFinish(typeof opts.finish === 'string' ? parseArtworkFinish(opts.finish) : opts.finish);
  if (finish) params.set('_finish', finish);
  const communication = readCommunication(opts.communication);
  if (communication) params.set('_comm', communication);
  const member = readMember(opts.member);
  if (member) params.set('member', member);
  // The partner kit a piece carries travels with it, as `<id>@<revision>`.
  const kit = formatPartnerKitParam(opts.partnerKit);
  if (kit) params.set('_kit', kit);
  // Opt-in, off by default: only an explicit request writes the param.
  if (opts.durable) params.set('durable', '1');
  if (opts.hdr) params.set('hdr', '1');
  // Video controls: only what was given, validated the way the parser reads it back.
  if (opts.fps != null && numberIn(String(opts.fps), 1, 120, true) != null) params.set('fps', String(Math.round(Number(opts.fps))));
  if (opts.seconds != null && numberIn(String(opts.seconds), 0.5, 3600) != null) params.set('seconds', String(opts.seconds));
  if (opts.wait != null && numberIn(String(opts.wait), 0, 30) != null) params.set('wait', String(opts.wait));
  if (opts.codec && VIDEO_CODEC_ALIASES[String(opts.codec).toLowerCase()]) params.set('codec', VIDEO_CODEC_ALIASES[String(opts.codec).toLowerCase()]!);
  if (opts.vq === 'smaller' || opts.vq === 'balanced' || opts.vq === 'best') params.set('vq', opts.vq);
  // Only a real depth request writes the param: 'auto' is the default and junk is
  // not worth round-tripping, so both leave the link clean (the parser reads either
  // back as 'auto' anyway).
  {
    const d = opts.depth == null ? 'auto' : parseDepth(String(opts.depth));
    if (d !== 'auto') params.set('depth', String(d));
  }
  // Default (1 = the playhead frame) writes nothing; anything else goes through the
  // same clamp as the parser so a serialised link can't carry a value parse rejects.
  if (opts.sampleTimes !== undefined) params.set('sampletimes', validateSampleTimes(opts.sampleTimes).join(','));
  serializeMotionParams(params, opts);
  if (opts.cuts != null && parseCuts(String(opts.cuts)) > 1) params.set('cuts', String(parseCuts(String(opts.cuts))));
  if (opts.lang && opts.lang !== 'en') params.set('lang', opts.lang);
  // Unlike `ds` and `designv`, these two are written: a link whose emoji set did not
  // travel would draw placeholders for the recipient.
  if (opts.emoji?.trim()) params.set('emoji', opts.emoji.trim());
  if (opts.emojiFx?.trim()) params.set('emojifx', opts.emojiFx.trim());
  if (opts.emojiStyle?.trim()) params.set('emojistyle', opts.emojiStyle.trim());
  // Written, like the emoji set: a licence declared for a document belongs to it.
  if (opts.licence?.trim()) params.set('licence', opts.licence.trim());
  return params.toString();
}

function coerceFromString(input: InputSpec, raw: string): InputValue {
  if (input.type === 'number' && isAlias(raw)) return { ref: raw };
  switch (input.type) {
    case 'number':
      return Number(raw);
    case 'boolean':
      return raw === '1' || raw === 'true';
    case 'color':
      // A `{token.path}` alias is a token-backed colour; keep it as an unresolved
      // token value for the runtime to resolve (mirrors the asset _unresolved path).
      if (isAlias(raw)) return { ref: raw, _unresolved: true };
      // Colors are stored without # for compactness; restore it here.
      if (raw.length === 6 && /^[0-9a-fA-F]{6}$/.test(raw)) return '#' + raw;
      return raw;
    case 'asset':
      if (raw === '') return null;
      // Lightweight ref. The runtime resolves it before hydration. A Lolly tool
      // URL (a share link the user dropped into the picker) is a 'remote' asset
      // the runtime re-renders via host.compose.renderUrl; a plain id is a
      // 'library' asset resolved via host.assets.get.
      return { source: isToolUrl(raw) ? 'remote' : 'library', id: raw, _unresolved: true };
    case 'file':
      // Files can't ride in a URL as bytes. In CLI transport a file param is a
      // filesystem path (--photo=./pic.jpg); the CLI loads its bytes into a
      // FileRef before createRuntime. In the web shell this unresolved ref carries
      // no bytes, so the runtime treats it as blank (resolveInitialValue).
      return raw ? { __file: true, path: raw, _unresolved: true } : null;
    case 'blocks':
      // Accept legacy JSON format and compact tilde-delimited format.
      if (raw.startsWith('[')) {
        try { return JSON.parse(raw) as InputValue; } catch { return []; }
      }
      return decodeBlocksCompact(raw, input.fields ?? []);
    case 'table':
      // Accept JSON ({columns, rows}) and the compact tilde-delimited form
      // (header row first). Either way the grid is normalized on entry.
      if (raw.startsWith('{')) {
        try { return normalizeTableValue(JSON.parse(raw)) ?? { columns: [], rows: [] }; }
        catch { return { columns: [], rows: [] }; }
      }
      return decodeTableCompact(raw);
    // NOTE: 'vector' has no single-param form - each field is its own flat param
    // ("<inputId>.<fieldId>"), handled in parseUrlState.
    case 'longtext':
      if (input.default && typeof input.default === 'object' && !Array.isArray(input.default) && raw.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as InputValue;
        } catch {
          // Fall through to raw string
        }
      }
      return raw;
    default:
      return raw;
  }
}

function coerceToString(input: UrlSerializableInput, value: InputValue, keepUserIds = false, inlineBakedAssets = false): string {
  if (input.type === 'boolean') return value ? '1' : '0';
  if (input.type === 'asset' && value && typeof value === 'object') {
    const ref = value as AssetRef;
    // A baked ref's data: URL can't ride in a link; serialize its provenance
    // (the canonical embed URL) so the recipient degrades to a live re-render.
    // No provenance → the 'baked/…' id itself, which degrades to a graceful drop.
    return assetIdForUrl(ref);
  }
  // A token-backed colour serialises to its reference ('{color.brand.jungle}'),
  // so a shared link re-resolves against the destination's tokens (canonical).
  if (isTokenValue(value)) return value.ref;
  // Blocks emit the compact tilde form (plan 171: engine-owned, so CLI/web links
  // match byte-for-byte; the encoder handles baked refs via assetIdForUrl and the
  // user/ policy per field). The JSON fallback covers what compact structurally
  // can't carry: an empty array, or an input with no declared fields - there
  // blocksForUrl still degrades baked refs so a frozen image never inlines its
  // data: URL into the query.
  if (input.type === 'blocks') {
    const compact = encodeBlocksCompact(value, input.fields ?? [], { keepUserIds, inlineBakedAssets });
    return compact ?? JSON.stringify(blocksForUrl(value) ?? []);
  }
  if (input.type === 'table') return encodeTableCompact(normalizeTableValue(value));
  if (input.type === 'longtext' && value && typeof value === 'object' && !Array.isArray(value)) {
    return JSON.stringify(value);
  }
  // 'vector' is serialised per-field in serializeUrlState, not here.
  return String(value);
}

/**
 * Decode a compact tilde-delimited block string into an array of row objects.
 * Format: "v1a,v1b,v1c~v2a,v2b,v2c~..."
 * Field values are decodeURIComponent'd. Color fields get their # restored.
 */
function decodeBlocksCompact(str: string, fields: BlockFieldSpec[]): InputValue[] {
  if (!str || !fields.length) return [];
  return str.split('~').filter(Boolean).map(item => {
    // Cap to exactly fields.length parts: the encoder percent-encodes ',' and '~'
    // inside values, so any *raw* comma is a hand-edited URL. Folding the overflow
    // back into the last field contains the damage - a stray comma can only ever
    // corrupt the final field instead of shifting every field after it.
    const parts = splitToFields(item, fields.length);
    const obj: { [key: string]: InputValue | undefined } = {};
    fields.forEach((f, i) => {
      const part = parts[i] ?? '';
      // A lone '%' (or other malformed escape) in a hand-edited URL makes
      // decodeURIComponent throw URIError, which would abort the whole tool
      // load. Degrade gracefully: fall back to the raw part for that field.
      let raw: string;
      try {
        raw = decodeURIComponent(part);
      } catch {
        raw = part;
      }
      if (f.type === 'asset') {
        // Lightweight ref by id; the runtime resolves it before hydration
        // (resolveAssetRefs descends into block asset fields). A tool URL is a
        // 'remote' compose-rendered ref; a plain id is a 'library' asset. Empty
        // → no image.
        obj[f.id] = raw ? { source: isToolUrl(raw) ? 'remote' : 'library', id: raw, _unresolved: true } : null;
      } else if (f.type === 'color' && /^[0-9a-fA-F]{3,8}$/.test(raw)) {
        // Restore the '#' the encoder stripped - but ONLY for a bare hex body. A
        // CSS var()/keyword/token colour was never stripped, so prepending '#'
        // here would corrupt it (e.g. `#transparent`, `#var(--brand-primary,…)`).
        obj[f.id] = '#' + raw;
      } else {
        obj[f.id] = raw;
      }
    });
    return obj;
  });
}

/** A real hex colour (`#rgb`..`#rrggbbaa`) - only these lose their '#' in the
 *  compact blocks form (restored by decodeBlocksCompact). A CSS var()/keyword/token
 *  colour is left verbatim. */
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

/**
 * Encode a blocks array into the compact tilde-delimited URL format, or null only
 * when it structurally can't be one (not an array, empty, or no declared fields) -
 * the caller falls back to the lossless JSON form.
 *
 * Engine-owned since plan 171 (moved from the web shell's lib/blocks-url.ts, which
 * now re-exports it) so every shell mints the SAME compact link for the same state:
 * before the move, the CLI/engine path always emitted the 1.5-10x larger JSON form.
 *
 * Format: rows joined by '~', each row its declared fields joined by ',' in FIELD
 * ORDER - the order IS the wire format, so a blocks `fields` list is append-only
 * forever (schemas/blocks-wire-order.json pins every list; validate-catalog
 * enforces it). Each value is encodeURIComponent'd with '~' hand-escaped (it is
 * unreserved, so encodeURIComponent leaves it raw and it would split the row);
 * real hex colours drop their '#'; trailing empty fields are trimmed (decode
 * re-pads). The compact string is a query-param VALUE and always travels through
 * one more url-encode layer (URLSearchParams / encodeURIComponent), so the load
 * boundary's single decode restores in-value %2C/%7E escapes intact - same
 * discipline as encodeTableCompact.
 *
 * `keepUserIds` is the ADDRESS-BAR variant: a `user/…` upload id is device-local,
 * so it resolves on a refresh/bookmark of THIS device; everywhere else it is
 * blanked - a link that referenced one would not resolve on another device.
 */
export function encodeBlocksCompact(
  items: InputValue,
  fields: BlockFieldSpec[],
  opts: { keepUserIds?: boolean; inlineBakedAssets?: boolean } = {},
): string | null {
  if (!Array.isArray(items) || !items.length || !fields.length) return null;
  // Required-line slot values (and line markers on manifests without a positional `line` field) use the JSON form.
  const hasLineField = fields.some(f => f.id === 'line');
  if (items.some(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const row = item as Record<string, unknown>;
    if (Object.hasOwn(row, 'lineFields') && row.lineFields !== undefined) return true;
    if (Object.hasOwn(row, 'keepConstraints') && row.keepConstraints !== undefined) return true;
    return !hasLineField && typeof row.line === 'string' && row.line.length > 0;
  })) return null;
  const cell = (s: string): string => encodeURIComponent(s).replace(/~/g, '%7E');
  return items.map(item => {
    const row = (item && typeof item === 'object' ? item : {}) as Record<string, InputValue | undefined>;
    const vals = fields.map(f => {
      // A row that OMITS a field means "the field's declared default" (the JSON
      // wire form preserved that by omission), but this positional form has no
      // absent token - decode re-pads a missing part to an explicit '' - so the
      // default must be materialised at encode time or a sparse row (a hook /
      // composition seed) loses it on the round-trip. An explicit '' (a cleared
      // field) still encodes as '' and stays cleared.
      const raw = row[f.id] !== undefined ? row[f.id] : (f as { default?: InputValue }).default;
      // Asset sub-fields hold an AssetRef - share its link-safe id (a baked ref
      // shares as its provenance URL via assetIdForUrl, never its data: bytes).
      if (f.type === 'asset') {
        if (opts.inlineBakedAssets && isBakedRef(raw) && String((raw as AssetRef).url ?? '').startsWith('data:')) {
          return cell(String((raw as AssetRef).url));
        }
        const id = raw && typeof raw === 'object' ? assetIdForUrl(raw as AssetRef) : typeof raw === 'string' ? raw : '';
        return cell(id && (opts.keepUserIds || !String(id).startsWith('user/')) ? String(id) : '');
      }
      let v = String(raw ?? '');
      if (f.type === 'color' && HEX_COLOR.test(v)) v = v.slice(1);
      return cell(v);
    });
    let end = vals.length;
    while (end > 0 && vals[end - 1] === '') end--;
    return vals.slice(0, end).join(',');
  }).join('~');
}

/**
 * Encode a table value into the single-param compact form:
 *   "Col1,Col2,Col3~r1c1,r1c2,r1c3~r2c1,..."
 * - the header row first, then one tilde-delimited segment per data row. Every
 * cell is encodeURIComponent'd, so commas/tildes/newlines INSIDE a cell become
 * %-escapes and never collide with the separators. Unlike the blocks compact
 * form (which the web shell pushes into share links raw for readability), a
 * table param must always travel through one more layer of URL encoding
 * (URLSearchParams / encodeURIComponent) so cell escapes survive the one
 * decode the load boundary performs - prose cells make separator characters
 * far too common to bail to JSON instead.
 */
export function encodeTableCompact(t: TableValue | null): string {
  if (!t) return '';
  // '~' is unreserved, so encodeURIComponent leaves it RAW - escape it by hand
  // or a tilde inside a cell splits the row segments on decode.
  const cell = (c: string): string => encodeURIComponent(c).replace(/~/g, '%7E');
  const row = (r: string[]): string => r.map(cell).join(',');
  return [row(t.columns), ...t.rows.map(row)].join('~');
}

/**
 * Decode the compact table form back into a normalized {@link TableValue}.
 * The first tilde segment is the header row; each remaining segment is one data
 * row, capped to the header's column count (overflow from a hand-edited raw
 * comma folds into the last cell, mirroring decodeBlocksCompact). A malformed
 * %-escape in a cell degrades to the raw text rather than aborting the load.
 */
export function decodeTableCompact(str: string): TableValue {
  if (!str) return { columns: [], rows: [] };
  const dec = (part: string): string => {
    try { return decodeURIComponent(part); } catch { return part; }
  };
  const segments = str.split('~');
  const columns = (segments[0] ?? '').split(',').map(dec);
  const rows = segments.slice(1).filter(Boolean).map(seg =>
    splitToFields(seg, columns.length).map(dec));
  return normalizeTableValue({ columns, rows }) ?? { columns: [], rows: [] };
}

// Split into at most `count` comma-separated parts, joining any overflow back into
// the final part (so a raw, un-encoded comma can't shift the field alignment past
// the schema). Unlike String.split(s, limit), the tail is preserved, not dropped.
function splitToFields(str: string, count: number): string[] {
  const parts = str.split(',');
  if (parts.length <= count) return parts;
  return [...parts.slice(0, count - 1), parts.slice(count - 1).join(',')];
}
