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
 * this module into the /info search script with docs-rank.ts. The app loads it at start-up,
 * so it is kept small.
 */

const GENERATED = 'formats|convert|music';
const FOLDER = new RegExp(`^(start|create|build|manage|operate|trust|${GENERATED})$`);
const PAGE = new RegExp(`^(${GENERATED})/(?!index$)`);

/** True for a folder that is part of a page's path, so never a language. */
export const isDocsFolder = (segment: string): boolean => FOLDER.test(segment);

/** True for a folder of generated pages. */
export const isGeneratedFolder = (segment: string): boolean => PAGE.test(`${segment}/`);

/** The file to fetch for a page, under its /info base. */
export const docsPageFile = (path: string): string => path + (PAGE.test(path) ? '/index.html' : '.html');

/** The address to link to for a page, under its /info base: a folder for a generated page. */
export const docsPageAddress = (path: string): string =>
  PAGE.test(path) ? `${path}/` : path.endsWith('/index') && isGeneratedFolder(path.slice(0, -6)) ? path.slice(0, -5) : `${path}.html`;
