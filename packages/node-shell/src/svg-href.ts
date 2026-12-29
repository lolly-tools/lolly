// SPDX-License-Identifier: MPL-2.0
/**
 * Every spelling of an SVG `href`, for the passes that decide which pictures resvg may
 * load. resvg reads an attribute by its namespace, so `xlink:href`, `a:href` and a prefix
 * in any script all name the same picture once the file declares that prefix. A pass that
 * knows only `xlink:` leaves the others for resvg to open from the disk.
 *
 * Groups: 1 the attribute up to its quote, 2 the quoted value, 3 or 4 the value itself.
 */
export const SVG_HREF = /(\s(?:[^\s:=<>"'/]+:)?href\s*=\s*)("([^"]*)"|'([^']*)')/gi;
