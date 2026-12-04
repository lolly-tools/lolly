// SPDX-License-Identifier: MPL-2.0
/** Counts decisions made by text emitters, without reading or measuring a document. */
import type { ExportTextReport } from '@lolly-tools/core/host-v1';
import { fontStandInNotice } from './font-assets.ts';

export type ExportTextFace = ExportTextReport['faces'][number];

/** Resolved text-emission mode for a single vector export format. */
export interface TextModeResolution {
  mode: ExportTextReport['mode'];
  /** True when the emitter should convert text runs to vector outlines. */
  outline: boolean;
  /** Set when `live` was requested on a geometry-only format (EPS, DXF, WMF). */
  refused?: string;
}

const GEOMETRY_ONLY_FORMATS = new Set(['eps', 'eps-cmyk', 'dxf', 'wmf']);

/**
 * Resolve the text mode for a vector format from an explicit `_text` / `--text`
 * request and the legacy `convertPaths` boolean (plan 383).
 *
 * "No request" is an absent `text` with `convertPaths` at its default (`false` or
 * `undefined`). `convertPaths: true` reads as `outline`.
 */
export function textModeFor(format: string, text?: string | null, convertPaths?: boolean): TextModeResolution {
  const fmt = format.trim().toLowerCase();
  const raw = typeof text === 'string' ? text.trim().toLowerCase() : '';
  const req: 'outline' | 'live' | null =
    raw === 'outline' || raw === 'live' ? raw : convertPaths === true ? 'outline' : null;

  if (GEOMETRY_ONLY_FORMATS.has(fmt)) {
    if (req === 'live') {
      return {
        mode: 'outline',
        outline: true,
        refused: `--text=live cannot apply to "${format}": the format carries no text, only geometry. Text was outlined.`,
      };
    }
    return { mode: 'outline', outline: true };
  }
  if (fmt === 'emf') {
    return req === 'outline' ? { mode: 'outline', outline: true } : { mode: 'live', outline: false };
  }
  if (fmt === 'pdf' || fmt === 'pdf-cmyk') {
    return req === 'outline' ? { mode: 'outline', outline: true } : { mode: 'embed', outline: false };
  }
  return req === 'live' ? { mode: 'live', outline: false } : { mode: 'outline', outline: true };
}

export interface TextReportBuilder {
  add(face: Omit<ExportTextFace, 'runs'>, runs?: number): void;
  setHiddenText?(on: boolean): void;
  setTagged?(on: boolean, untaggedReason?: string): void;
  report(): ExportTextReport;
}

export function createTextReport(mode: ExportTextReport['mode']): TextReportBuilder {
  const faces = new Map<string, ExportTextFace>();
  let hiddenText = false;
  let tagged = false;
  let untaggedReason: string | undefined;
  return {
    add(face, runs = 1) {
      if (!(runs > 0)) return;
      const key = JSON.stringify([face.asked, face.drawn, face.how, face.why ?? '']);
      const old = faces.get(key);
      if (old) old.runs += runs;
      else faces.set(key, { asked: face.asked, drawn: face.drawn, how: face.how, ...(face.why ? { why: face.why } : {}), runs });
    },
    setHiddenText(on: boolean) { hiddenText = on; },
    setTagged(on: boolean, reason?: string) {
      tagged = on;
      untaggedReason = on ? undefined : reason;
    },
    report() {
      const key = (f: ExportTextFace) => [f.asked, f.drawn, f.how, f.why ?? ''];
      const compare = (a: ExportTextFace, b: ExportTextFace): number => {
        const x = key(a), y = key(b);
        for (let i = 0; i < x.length; i++) {
          if (x[i]! < y[i]!) return -1;
          if (x[i]! > y[i]!) return 1;
        }
        return 0;
      };
      return {
        textReport: 1, mode, hiddenText, tagged,
        ...(untaggedReason ? { untaggedReason } : {}),
        faces: [...faces.values()].map(f => ({ ...f })).sort(compare),
      };
    },
  };
}

/**
 * A face with no font file on this host. The owner can mend this by adding the file, so
 * a strict run refuses. A face that lacks a character and hands the line to the next
 * face in its stack is how a second script is meant to be drawn, and is only reported.
 */
export function textReportMissingFiles(report: ExportTextReport): ExportTextFace[] {
  return report.faces.filter(f => f.why === 'no-file');
}

const drawn = (f: ExportTextFace): string => `${f.runs} ${f.runs === 1 ? 'line was' : 'lines were'} drawn in ${f.drawn}.`;

/**
 * A face the design system gave for a family with no file (plan 376) is recorded with the
 * way it drew (`outlined` or `embedded`) and the stand-in as `drawn`. The notice is said
 * once for each pair, and a strict run does not refuse a stand-in.
 */
const givenStandIn = (f: ExportTextFace): boolean => f.how !== 'stand-in' && f.asked.toLowerCase() !== f.drawn.toLowerCase();

/**
 * Whether the stand-in that drew `asked` comes from a shared root, which Lolly supplies,
 * rather than from the design system. Each shell answers from its own font table; left
 * out, every stand-in reads as the design system's.
 */
export type StandInFromLolly = (asked: string, drawn: string) => boolean;

/** The stand-in notices alone, for an export that draws text with no other report line (a raster). */
export function textReportStandInLines(report: ExportTextReport, fromLolly?: StandInFromLolly): string[] {
  const said = new Set<string>();
  return report.faces.filter(givenStandIn).flatMap(f => {
    const key = `${f.asked.toLowerCase()}\u0000${f.drawn.toLowerCase()}`;
    if (said.has(key)) return [];
    said.add(key);
    return [fontStandInNotice(f.asked, f.drawn, fromLolly?.(f.asked, f.drawn) === true)];
  });
}

/** The same export note in every shell: one sentence pair for each face that did not draw its own words. */
export function textReportLines(report: ExportTextReport, fromLolly?: StandInFromLolly): string[] {
  const count = (f: ExportTextFace): string => `${f.runs} ${f.runs === 1 ? 'line was' : 'lines were'}`;
  const notes = report.faces.flatMap(f => {
    if (f.how === 'stand-in') {
      return [f.why === 'no-glyph'
        ? `${f.asked} does not have every character ${f.runs === 1 ? 'this line uses' : 'these lines use'}. ${drawn(f)}`
        : `${f.asked} has no font file in this design system. ${drawn(f)}`];
    }
    if (f.how === 'pictured' && f.why === 'no-file') return [`${f.asked} has no font file in this design system. ${count(f)} drawn as a picture.`];
    if (f.how === 'live' && f.why === 'no-file') return [`${f.asked} has no font file in this design system. ${count(f)} kept as live text.`];
    return [];
  });
  return [...textReportStandInLines(report, fromLolly), ...notes];
}

/**
 * A report from an emitter that gives the family it was asked for as the family that drew
 * (the Design drawing operations do), with each family the host draws by a stand-in named
 * as the stand-in. `standIn` answers for a family the host has no file for. Live text is
 * left as it is: the file gives the asked family, and the reader's machine draws the words.
 */
export function textReportWithStandIns(report: ExportTextReport, standIn: (family: string) => string | undefined): ExportTextReport {
  const sink = createTextReport(report.mode);
  for (const f of report.faces) {
    const family = (f.how === 'outlined' || f.how === 'embedded') && f.asked.toLowerCase() === f.drawn.toLowerCase() ? standIn(f.asked) : undefined;
    sink.add(family ? { asked: f.asked, drawn: family, how: f.how } : f, f.runs);
  }
  return {
    ...sink.report(),
    hiddenText: report.hiddenText,
    tagged: report.tagged,
    ...(report.untaggedReason ? { untaggedReason: report.untaggedReason } : {}),
  };
}
