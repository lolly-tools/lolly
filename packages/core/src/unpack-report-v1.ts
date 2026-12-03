// SPDX-License-Identifier: MPL-2.0
/** Facts read from a source document. No field grants a licence. */
export const UNPACK_REPORT_FORMAT = 'unpack-report-v1' as const;
export const UNPACK_SOURCE_KINDS = ['pdf', 'ai', 'svg'] as const;
export const UNPACK_MARK_KINDS = ['logo', 'table', 'outlined-text', 'panel', 'drawing'] as const;
export const UNPACK_HEX_ORIGINS = ['stated', 'from-rgb', 'drawn'] as const;
export const UNPACK_FONT_FORMATS = ['ttf', 'otf', 'cff', 'pfb', 'woff', 'woff2'] as const;
export const UNPACK_FONT_PERMISSIONS = ['installable', 'restricted', 'preview-print', 'editable', 'unknown'] as const;

/** A colour as the document stated it: its space, its operands (each 0 to 1) and a spot colourant's name. */
export interface UnpackPaintV1 { space: string; values: number[]; spot?: string }
export interface UnpackFontV1 {
  family: string;
  name?: string;
  ext?: (typeof UNPACK_FONT_FORMATS)[number];
  subset?: boolean;
  installable?: boolean;
  embedding?: {
    permission: (typeof UNPACK_FONT_PERMISSIONS)[number];
    noSubsetting: boolean;
    bitmapOnly: boolean;
    fsType: number | null;
  };
  share?: number;
  system?: boolean;
}
export interface UnpackMarkV1 {
  file: string;
  /** One-based source page. Its hash is report.source.sha256. */
  page: number;
  fills: Array<{ hex: string; source?: UnpackPaintV1 }>;
  kind?: (typeof UNPACK_MARK_KINDS)[number];
  score?: number;
  why?: string;
  ground?: string;
  dropped?: { text: number; background: number; pictures: number };
}
export interface UnpackSwatchV1 {
  name: string;
  hex: string;
  hexFrom: (typeof UNPACK_HEX_ORIGINS)[number];
  page: number;
  cmyk?: [number, number, number, number];
  spot?: string;
  drawn?: UnpackPaintV1;
  agrees?: boolean;
  evidence?: string[];
}
export interface UnpackReportV1 {
  format: typeof UNPACK_REPORT_FORMAT;
  source: {
    name: string;
    sha256: string;
    kind: (typeof UNPACK_SOURCE_KINDS)[number];
    pages: number;
    title?: string;
  };
  scanned: {
    /** One-based pages as sorted ranges, such as 4-6,9. */
    pages: string;
    /** First omitted mark's one-based page, or null when the listing is complete. */
    moreMarksFrom: number | null;
  };
  marks: UnpackMarkV1[];
  fonts: UnpackFontV1[];
  notices: Array<{ code: string; pages?: number; message?: string }>;
  swatches?: UnpackSwatchV1[];
}
