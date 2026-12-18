// SPDX-License-Identifier: MPL-2.0
/**
 * Shared DOM-to-DocBlock lowering lives in `@lolly-tools/node-shell/doc-blocks` so the
 * browser shell and headless Node CLI export identical WordprocessingML from DOM nodes.
 */
export { domToDocBlocks, domToRichDoc, type FlatDocBlock } from '@lolly-tools/node-shell/doc-blocks';
