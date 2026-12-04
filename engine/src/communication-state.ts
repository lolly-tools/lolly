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

/** Read a single brand member id from a document, flag, or URL parameter (plan 391). */
export function readMember(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && [...trimmed].length <= 160 ? trimmed : null;
}

/** Read `__member` from a Design document's stored values object. */
export function savedMember(values: unknown): string | null {
  return values && typeof values === 'object' && !Array.isArray(values) && Object.hasOwn(values, '__member')
    ? readMember((values as Record<string, unknown>).__member) : null;
}
