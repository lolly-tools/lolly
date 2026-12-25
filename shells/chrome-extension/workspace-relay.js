// SPDX-License-Identifier: MPL-2.0
// Loaded only by the content script the worker registers for an approved workspace.
// It runs in the extension's isolated world, so a page cannot set this value.
globalThis.LOLLY_APPROVED_WORKSPACE = location.origin;
