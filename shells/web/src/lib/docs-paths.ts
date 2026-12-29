// SPDX-License-Identifier: MPL-2.0
/**
 * Where each /info page is served from, by page path. Three kinds exist:
 *
 *   index               /info/index.html
 *   create/using        /info/create/using.html      a guide in its section folder
 *   formats/svg         /info/formats/svg/           a page the docs build generates
 *
 * The generated pages (file formats, conversions, music genres) are folders with an
 * index.html, so `formats/svg.html` does not exist. The app's docs reader, both docs
 * searches and Ask read their addresses here. No DOM and no fetch: docs/build.ts bundles
 * this module into the /info search script with docs-rank.ts.
 */

/** The section folders a guide's path starts with. */
export const DOCS_SECTION_FOLDERS: ReadonlySet<string> = new Set(['start', 'create', 'build', 'manage', 'operate', 'trust']);

/** The folders of generated pages. */
export const DOCS_GENERATED_FOLDERS: ReadonlySet<string> = new Set(['formats', 'convert', 'music']);

/** True for a folder that is part of a page's path, so never a language. */
export const isDocsFolder = (segment: string): boolean =>
  DOCS_SECTION_FOLDERS.has(segment) || DOCS_GENERATED_FOLDERS.has(segment);

const isGenerated = (path: string): boolean => {
  const slash = path.indexOf('/');
  return slash > 0 && DOCS_GENERATED_FOLDERS.has(path.slice(0, slash));
};
const HUB = /^([a-z]+)\/index$/;

/** The file to fetch for a page, under its /info base. */
export function docsPageFile(path: string): string {
  return isGenerated(path) && !HUB.test(path) ? `${path}/index.html` : `${path}.html`;
}

/** The address to link to for a page, under its /info base: a folder for a generated page. */
export function docsPageAddress(path: string): string {
  if (!isGenerated(path)) return `${path}.html`;
  const hub = HUB.exec(path);
  return hub ? `${hub[1]}/` : `${path}/`;
}
