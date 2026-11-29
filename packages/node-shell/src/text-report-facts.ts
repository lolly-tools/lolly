// SPDX-License-Identifier: MPL-2.0
/** Internal shaping facts, kept off the HostV1 contract and out of exported bytes. */
const faces = new WeakMap<object, readonly number[]>();
export function rememberTextFaces<T extends object>(result: T, used: ReadonlySet<number>): T {
  faces.set(result, [...used].sort((a, b) => a - b));
  return result;
}
export function shapedTextFaces(result: object): readonly number[] { return faces.get(result) ?? [0]; }
