// SPDX-License-Identifier: MPL-2.0
/** An opaque id: kept verbatim, never inferred from a label or a purpose. */
export function readCommunication(value: unknown): string | null {
  return typeof value === 'string' && value.length <= 320 && [...value].length <= 160 && value.trim() ? value : null;
}

/** The record's own key only; a session's prototype supplies no document metadata. */
export function savedCommunication(values: unknown): string | null {
  return values && typeof values === 'object' && !Array.isArray(values) && Object.hasOwn(values, '__communication')
    ? readCommunication((values as Record<string, unknown>).__communication) : null;
}
