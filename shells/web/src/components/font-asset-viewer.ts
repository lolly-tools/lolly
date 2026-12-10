// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import fontkit from '@pdf-lib/fontkit';
import { readFontEmbedding, parseFontMetadata } from '../lib/font-utils.ts';
import { collectionFaces, extractCollectionFace, isFontCollection } from '../lib/font-collection.ts';
import { readType1FontInfo, type Type1FontInfo } from '../lib/font-type1.ts';
import type { AssetViewerSource } from '../lib/asset-viewer-source.ts';
import { viewerButton, viewerField, viewerSelect } from './asset-viewer-controls.ts';
import { mountGlyphInspector, type InspectedFont } from './font-glyph-inspector.ts';
import { pillSliderHtml, showPillSlider } from './pill-slider.ts';
import { segHtml, wireSeg } from '../lib/seg.ts';
import { t, tRaw } from '../i18n.ts';
import type { UserFontsHost } from '../user-fonts.ts';
function canInstallFonts(host: HostV1): host is HostV1 & UserFontsHost {
  return ['_uploadUserAsset', '_deleteUserAsset', '_exportUserAssets', '_getBlob'].every(key => typeof Reflect.get(host.assets, key) === 'function');
}
interface Axis { name: string; min: number; default: number; max: number }
/** One face to show: the sfnt to read, the bytes FontFace and "Add to my fonts" take, and the collection context when there is one. */
interface FaceInput { sfnt: Uint8Array; original: Uint8Array; filename: string; collection?: { chooser: HTMLElement; index: number; count: number } }

function detailList(rows: Array<[string, string]>): HTMLDListElement {
  const details = document.createElement('dl'); details.className = 'asset-font-details';
  for (const [label, value] of rows) {
    const term = document.createElement('dt'), definition = document.createElement('dd'); term.textContent = t(label); definition.textContent = value; details.append(term, definition);
  }
  return details;
}

/** Type 1 is recognised and described from its cleartext header, never drawn. */
function mountType1Notice(root: HTMLElement, info: Type1FontInfo, source: AssetViewerSource): () => void {
  const note = document.createElement('p'); note.className = 'asset-viewer-status'; note.setAttribute('role', 'status');
  note.textContent = t('Type 1 fonts (PFA and PFB) cannot be previewed or added to your fonts. Convert this font to OpenType first.');
  const content = document.createElement('div'); content.className = 'asset-font-content';
  const rows: Array<[string, string]> = [['Family', info.familyName || info.fontName || source.name], ['Style', info.weight], ['Full name', info.fullName], ['PostScript name', info.fontName], ['Version', info.version], ['Notice', info.notice]];
  content.append(detailList([...rows.filter(([, value]) => value), ['Format', `Type 1 (${info.container.toUpperCase()})`], ['Licence', source.licence ?? 'Not supplied']]));
  if (source.thumbnail) { const image = document.createElement('img'); image.className = 'asset-viewer-fallback'; image.src = source.thumbnail; image.alt = t('Provider preview'); content.append(image); }
  root.replaceChildren(note, content);
  return () => {};
}

export async function mountFontAssetViewer(root: HTMLElement, bytes: Uint8Array, source: AssetViewerSource, signal: AbortSignal, host?: HostV1): Promise<() => void> {
  const type1 = readType1FontInfo(bytes);
  if (type1) return mountType1Notice(root, type1, source);
  let sfnt = bytes;
  const signature = new TextDecoder().decode(bytes.subarray(0, 4));
  if (signature === 'wOFF' || signature === 'wOF2') { if (bytes.length < 20 || new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(16) > 32 * 1024 * 1024) throw new Error('The expanded font is too large for an inline preview.'); }
  if (signature === 'wOFF') sfnt = (await import('@lolly/engine')).woffToSfnt(bytes);
  if (signature === 'wOF2') sfnt = await (await import('@lolly-tools/node-shell/woff2')).decodeWoff2(bytes);
  signal.throwIfAborted();
  // A WOFF2 file can wrap a collection too, so the check runs on the decoded bytes.
  if (isFontCollection(sfnt)) return mountCollection(root, sfnt, source, signal, host);
  return mountFace(root, { sfnt, original: bytes, filename: source.name }, source, signal, host);
}

/** A face chooser over a TTC/OTC. Each choice is copied out as its own sfnt, and the previous face is released once the new one is showing. */
async function mountCollection(root: HTMLElement, collection: Uint8Array, source: AssetViewerSource, signal: AbortSignal, host?: HostV1): Promise<() => void> {
  const faces = collectionFaces(collection), readable = faces.filter(face => face.extension);
  const select = document.createElement('select'); select.className = 'field-select';
  for (const face of faces) {
    const option = document.createElement('option'); option.value = String(face.index); option.disabled = !face.extension;
    option.textContent = face.extension ? face.label || tRaw('Face {n}', { n: face.index + 1 }) : tRaw('Face {n} (damaged)', { n: face.index + 1 }); select.append(option);
  }
  const chooser = viewerField('Face', select, document.createElement('div'));
  const stem = (source.name.split('/').pop() ?? '').replace(/\.[^.]+$/, '') || 'font';
  let shown: (() => void) | undefined, loading: AbortController | undefined;
  const show = async (index: number) => {
    loading?.abort();
    const own = new AbortController(), stop = () => own.abort(), focused = chooser.contains(document.activeElement);
    loading = own; signal.addEventListener('abort', stop, { once: true });
    try {
      const face = extractCollectionFace(collection, index);
      const dispose = await mountFace(root, { sfnt: face, original: face, filename: `${stem}-${index + 1}.${faces[index]?.extension ?? 'ttf'}`, collection: { chooser, index, count: faces.length } }, source, own.signal, host);
      if (own.signal.aborted) { dispose(); return; }
      shown?.(); shown = dispose; loading = undefined;
      if (focused) select.focus();
    } catch (error) {
      if (own.signal.aborted) return;
      loading = undefined; shown?.(); shown = undefined;
      throw error;
    } finally { signal.removeEventListener('abort', stop); }
  };
  const failed = (error: unknown) => {
    if (signal.aborted) return;
    const toolbar = document.createElement('div'); toolbar.className = 'asset-viewer-toolbar'; toolbar.append(chooser);
    const status = document.createElement('p'); status.className = 'asset-viewer-status'; status.setAttribute('role', 'alert');
    status.textContent = t(error instanceof Error ? error.message : 'This face could not be previewed.');
    root.replaceChildren(toolbar, status);
  };
  select.addEventListener('change', () => { void show(Number(select.value)).catch(failed); });
  // The first readable face opens. When it cannot load, the chooser stays so another face can be tried.
  select.value = String(readable[0]!.index);
  await show(readable[0]!.index).catch(error => { if (readable.length > 1) failed(error); else throw error; });
  return () => { loading?.abort(); shown?.(); shown = undefined; };
}

async function mountFace(root: HTMLElement, input: FaceInput, source: AssetViewerSource, signal: AbortSignal, host?: HostV1): Promise<() => void> {
  const { sfnt, original: bytes } = input;
  const font = fontkit.create(sfnt);
  const variable = font as typeof font & { variationAxes?: Record<string, Axis>; namedVariations?: Record<string, Record<string, number>>; getVariation?: (settings: Record<string, number>) => unknown };
  const axes = variable.variationAxes ?? {}, values: Record<string, number> = {};
  const metadata = parseFontMetadata(sfnt.buffer.slice(sfnt.byteOffset, sfnt.byteOffset + sfnt.byteLength) as ArrayBuffer);
  const family = `lolly-preview-${crypto.randomUUID()}`;
  const face = new FontFace(family, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    { style: font.italicAngle ? 'italic' : 'normal', weight: axes.wght ? `${axes.wght.min} ${axes.wght.max}` : String(metadata?.weight ?? 400) });
  await face.load(); signal.throwIfAborted(); document.fonts.add(face);
  const own = new AbortController();
  const dispose = () => { own.abort(); document.fonts.delete(face); };
  signal.addEventListener('abort', dispose, { once: true });
  try {
    root.replaceChildren(); const toolbar = document.createElement('div'); toolbar.className = 'asset-viewer-toolbar asset-font-toolbar';
    if (input.collection) toolbar.append(input.collection.chooser);
    const content = document.createElement('div'); content.className = 'asset-font-content';
    const weight = String(metadata?.weight ?? axes.wght?.default ?? 400);
    const variation = () => Object.entries(values).map(([name, value]) => `"${name}" ${value}`).join(',');
    const dressed = new Set<HTMLElement>();
    /** Draw `el` in the loaded face at the chosen instance. */
    const dress = (el: HTMLElement) => { el.style.fontFamily = `"${family}"`; el.style.fontStyle = face.style; el.style.fontWeight = weight; el.style.fontVariationSettings = variation(); };
    const specimen = document.createElement('section'); specimen.className = 'asset-font-specimen';
    const sample = document.createElement('textarea'); sample.className = 'asset-font-sample'; sample.setAttribute('aria-label', t('Sample text')); sample.spellcheck = false;
    sample.value = 'The quick brown fox jumps over the lazy dog\nABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789'; dress(sample); sample.style.fontSize = '48px';
    /** The element a shared control's markup describes. Both controls escape their own labels. */
    const built = (markup: string): HTMLElement => { const holder = document.createElement('div'); holder.innerHTML = markup; return holder.firstElementChild as HTMLElement; };
    toolbar.append(built(segHtml('font-view', [{ id: 'sample', label: t('Specimen') }, { id: 'characters', label: t('Characters') }], 'sample', t('View'))));
    const sliders = document.createElement('div'); sliders.className = 'asset-font-axes';
    const slider = (label: string, min: number, max: number, step: number, value: number, format: (v: number) => string, onInput: (v: number) => void): HTMLInputElement => {
      sliders.append(built(pillSliderHtml({ label, min, max, step, value, format })));
      const control = sliders.lastElementChild!.querySelector<HTMLInputElement>('input')!;
      control.addEventListener('input', () => { showPillSlider(control, format); onInput(Number(control.value)); });
      return control;
    };
    const whole = (v: number) => String(Math.round(v));
    const size = slider(t('Size'), 8, 240, 1, 48, v => `${whole(v)} px`, v => { sample.style.fontSize = `${v}px`; });
    let glyphs: ReturnType<typeof mountGlyphInspector> | undefined;
    const repaintAxes = () => { const settings = variation(); sample.style.fontVariationSettings = settings; for (const el of dressed) el.style.fontVariationSettings = settings; glyphs?.refresh(); };
    const controls = new Map<string, HTMLInputElement>();
    for (const [name, axis] of Object.entries(axes).slice(0, 32)) {
      if (!/^[\x20-\x7e]{4}$/.test(name) || ![axis.min, axis.default, axis.max].every(Number.isFinite)) continue;
      values[name] = axis.default;
      const step = axis.max - axis.min > 20 ? 1 : (axis.max - axis.min) / 200 || 1;
      controls.set(name, slider(axis.name || name, axis.min, axis.max, step, axis.default, step === 1 ? whole : v => v.toFixed(2), v => { values[name] = v; repaintAxes(); }));
    }
    const instances = Object.entries(variable.namedVariations ?? {}).slice(0, 100);
    const instance = viewerSelect([['', 'Default'], ...instances.map(([name]) => [name, name] as [string, string])], toolbar, 'Instance'); instance.parentElement!.hidden = !instances.length;
    const reset = (coordinates?: Record<string, number>) => {
      for (const [name, control] of controls) { values[name] = coordinates?.[name] ?? axes[name]!.default; control.value = String(values[name]); showPillSlider(control, Number(control.step) === 1 ? whole : v => v.toFixed(2)); }
      repaintAxes();
    };
    instance.addEventListener('change', () => reset(variable.namedVariations?.[instance.value]));
    // A variable face opens on its regular weight when it has a named one, the weight most text is set in.
    const regular = axes.wght && axes.wght.default !== 400 ? instances.find(([, at]) => at.wght === 400 && Object.entries(at).every(([name, value]) => name === 'wght' || value === axes[name]?.default)) : undefined;
    if (regular) instance.value = regular[0];
    reset(regular?.[1]);
    const embedding = readFontEmbedding(sfnt.buffer.slice(sfnt.byteOffset, sfnt.byteOffset + sfnt.byteLength) as ArrayBuffer);
    const details = detailList([['Family', font.familyName ?? source.name], ['Style', font.subfamilyName ?? ''], ['PostScript name', font.postscriptName ?? ''], ['Format', source.format.toUpperCase()],
      ...(input.collection ? [['Collection face', `${input.collection.index + 1} / ${input.collection.count}`] as [string, string]] : []),
      ['Characters', String(font.characterSet.length)], ['Glyphs', String(font.numGlyphs)], ['Licence', source.licence ?? 'Not supplied'], ['Embedding flags', [embedding.permission, embedding.noSubsetting ? 'No subsetting' : '', embedding.bitmapOnly ? 'Bitmap embedding only' : ''].filter(Boolean).join(', ')]]);
    specimen.append(sample, details);
    const codes = font.characterSet.filter(cp => cp > 32 && cp <= 0x10ffff && cp !== 0x7f && cp !== 0xa0);
    /** The font the glyph view reads: the chosen instance of a variable face, else the face. */
    const current = (): InspectedFont => {
      if (controls.size && variable.getVariation) { try { return variable.getVariation({ ...values }) as InspectedFont; } catch { /* the default instance still draws */ } }
      const face: object = font;
      return face as InspectedFont;
    };
    const stem = (font.postscriptName || font.familyName || input.filename.replace(/\.[^.]+$/, '') || 'glyph').replace(/[^\w.-]+/g, '-');
    const showView = (view: string) => {
      const chars = view === 'characters';
      if (chars && !glyphs) { glyphs = mountGlyphInspector({ font: current, codes, dress: el => { dress(el); dressed.add(el); }, stem, signal: own.signal }); content.append(glyphs.el); }
      specimen.hidden = chars; size.closest<HTMLElement>('.pill-slider')!.hidden = chars; if (glyphs) glyphs.el.hidden = !chars;
      content.classList.toggle('is-characters', chars);
    };
    wireSeg(toolbar, { onChange: showView });
    if (host?.state) {
      const install = viewerButton('Add to my fonts', () => { void (async () => {
        install.disabled = true;
        try { signal.throwIfAborted(); const result = canInstallFonts(host)
          ? await (await import('../user-fonts.ts')).installFontFromBytes(host, bytes, { filename: input.filename })
          : await (await import('../lib/font-asset-handler.ts')).installFontAsset(host, new File([sfnt as Uint8Array<ArrayBuffer>], input.filename, { type: 'application/octet-stream' })); if (!signal.aborted) install.textContent = t(result ? 'Font added' : 'Font could not be added'); }
        catch { if (!signal.aborted) { install.textContent = t('Try again'); install.disabled = false; } }
      })(); }, toolbar);
      install.classList.add('asset-font-install');
    }
    content.append(specimen); root.append(toolbar, sliders, content);
    return () => { signal.removeEventListener('abort', dispose); dispose(); };
  } catch (error) { signal.removeEventListener('abort', dispose); dispose(); throw error; }
}
