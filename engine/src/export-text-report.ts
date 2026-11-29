// SPDX-License-Identifier: MPL-2.0
/** Counts decisions made by text emitters, without reading or measuring a document. */
import type { ExportTextReport } from '@lolly-tools/core/host-v1';

export type ExportTextFace = ExportTextReport['faces'][number];
export interface TextReportBuilder {
  add(face: Omit<ExportTextFace, 'runs'>, runs?: number): void;
  report(): ExportTextReport;
}

export function createTextReport(mode: ExportTextReport['mode']): TextReportBuilder {
  const faces = new Map<string, ExportTextFace>();
  return {
    add(face, runs = 1) {
      if (!(runs > 0)) return;
      const key = JSON.stringify([face.asked, face.drawn, face.how, face.why ?? '']);
      const old = faces.get(key);
      if (old) old.runs += runs;
      else faces.set(key, { asked: face.asked, drawn: face.drawn, how: face.how, ...(face.why ? { why: face.why } : {}), runs });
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
      return { textReport: 1, mode, hiddenText: false, tagged: false,
        faces: [...faces.values()].map(f => ({ ...f })).sort(compare) };
    },
  };
}

/**
 * A face with no font file on this host. The owner can mend this by adding the file, so
 * a strict run refuses. A face that lacks a character and hands the line to the next
 * face in its stack is how a second script is meant to be drawn, and is only reported.
 */
export function textReportMissingFiles(report: ExportTextReport): ExportTextFace[] {
  return report.faces.filter(f => f.how === 'stand-in' && f.why === 'no-file');
}

const drawn = (f: ExportTextFace): string => `${f.runs} ${f.runs === 1 ? 'line was' : 'lines were'} drawn in ${f.drawn}.`;

/** The same export note in every shell: one sentence pair for each face that did not draw its own words. */
export function textReportLines(report: ExportTextReport): string[] {
  return report.faces.filter(f => f.how === 'stand-in').map(f => f.why === 'no-glyph'
    ? `${f.asked} does not have every character ${f.runs === 1 ? 'this line uses' : 'these lines use'}. ${drawn(f)}`
    : `${f.asked} has no font file in this design system. ${drawn(f)}`);
}
