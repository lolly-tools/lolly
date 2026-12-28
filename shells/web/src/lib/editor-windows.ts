// SPDX-License-Identifier: MPL-2.0
/** Installed by the iOS shell. Other shells keep their own tab behaviour. */
import type { Runtime } from '../../../../engine/src/runtime.ts';
import type { WebProfileAPI } from '../bridge/profile.ts';

export type LibraryChange = 'projects' | 'uploads';
export interface LocalEditor {
  runtime: Pick<Runtime, 'getModel' | 'applyPatch' | 'resolveRefs'>;
  tool: string;
  version: string;
  slot(): string | null;
  excluded: readonly string[];
  writable(): boolean;
  allows?(id: string, value: unknown): boolean;
  applied(ids: readonly string[]): void;
}

export interface EditorWindows {
  profile(profile: WebProfileAPI): void;
  publish(change: LibraryChange): void;
  watch(refresh: () => Promise<void>, only?: LibraryChange): () => void;
  mount(editor: LocalEditor): { changed(): void; dispose(): void };
  saved(runtime: LocalEditor['runtime']): void;
}

export let editorWindows: EditorWindows | undefined;
export function installEditorWindows(windows: EditorWindows): void {
  editorWindows = windows;
}
