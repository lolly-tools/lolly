// SPDX-License-Identifier: MPL-2.0
/**
 * Whether a finished export went into the iOS Photos library.
 *
 * The export override writes the file to Documents/Lolly first, then asks the native
 * command (src-tauri/src/photos.rs) to add that file. The Tauri call is an argument so
 * the decision can be tested without a webview.
 */

/** The files Photos can show. photos.rs holds the same list. */
export const PHOTOS_FILE = /\.(png|jpe?g|heic|webp|gif|mp4|mov)$/i;

export type PhotosDeps = {
  ios: boolean;
  invoke: (command: string, args: { name: string }) => Promise<unknown>;
  log?: (message: string) => void;
};

/** False when this is not iOS, the file is no picture or video, access is off or
 *  Photos refuses. The caller then offers the share sheet, as for any other file. */
export async function savedToPhotos(name: string, deps: PhotosDeps): Promise<boolean> {
  if (!deps.ios || !PHOTOS_FILE.test(name)) return false;
  try {
    const outcome = await deps.invoke('save_export_to_photos', { name });
    if (outcome === 'saved') return true;
    deps.log?.(`Photos did not take ${name}: ${String(outcome)}`);
  } catch (err) {
    deps.log?.(`Saving ${name} to Photos failed: ${String(err)}`);
  }
  return false;
}
