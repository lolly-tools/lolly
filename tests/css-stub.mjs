// SPDX-License-Identifier: MPL-2.0
/**
 * Registers the stylesheet-import stub for the test run - see css-stub-hooks.mjs
 * for why it exists. Wired in via `--import` on the `test` script, so every
 * suite gets it without each file opting in.
 *
 * `registerHooks` runs the hook on the thread that imports. The older `register`
 * runs it on a second thread and blocks the first until it answers, once per module,
 * with no time limit. CI has twice stopped forever while a test file was loading.
 */
import { registerHooks } from 'node:module';
import { load } from './css-stub-hooks.mjs';

registerHooks({ load });
