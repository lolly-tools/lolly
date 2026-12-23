// SPDX-License-Identifier: MPL-2.0
/**
 * OS bookkeeping junk that rides along in an archive (or a dragged folder) but is not a
 * user asset. A macOS-made zip carries a `__MACOSX/` tree of `._name` AppleDouble
 * resource-fork stubs beside every real file, plus `.DS_Store`; Windows adds `Thumbs.db`
 * / `desktop.ini`. Left unfiltered, each became its own unreadable "VECTOR .bin" upload
 * (an `._foo.svg` matches the .svg extension test yet holds AppleDouble binary, so it
 * sanitises to nothing and renders blank). Skip them everywhere files are ingested.
 */
export function isIgnoredUploadName(name: string): boolean {
  const base = name.split('/').pop() || name;
  return /(^|\/)__MACOSX(\/|$)/.test(name)
    || base.startsWith('._')
    || base === '.DS_Store'
    || base === 'Thumbs.db'
    || base === 'desktop.ini'
    // What cameras and photo apps keep beside a picture.
    || /\.(xmp|thm|aae|lrcat|lrdata|picasa\.ini)$/i.test(base);
}
