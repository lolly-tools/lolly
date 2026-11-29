// SPDX-License-Identifier: MPL-2.0
/** Checks outside both document validation and credential verification. */
export const VALIDATION_NOT_CHECKED = ['painted-page', 'contrast', 'house-rules', 'text-overflow'] as const;
export const VALIDATION_SCOPE = 'Validation does not check the painted page, contrast, house rules or text that overflows.\nUse lolly check for those checks.\n';
