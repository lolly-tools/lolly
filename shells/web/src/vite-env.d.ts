// SPDX-License-Identifier: MPL-2.0
/**
 * Minimal typed view of the Vite-injected `import.meta.env`.
 *
 * We augment only the one flag the shell reads (PROD - it gates service-worker
 * registration in main) rather than pulling in `vite/client`, whose
 * ImportMetaEnv is `Record<string, any>`; that `any` would leak app-wide and
 * violate the strict-TS contract.
 */
interface ImportMetaEnv {
  readonly DEV?: boolean;
  readonly VITE_LIVE_RELAY?: string;
  readonly PROD: boolean;
  readonly BASE_URL?: string;
  // External base URL for the on-device model files (Vercel Blob); '' / undefined
  // means same-origin /models/. Read only by lib/models-base.ts.
  readonly VITE_MODELS_BASE?: string;
  readonly VITE_MODELS_BASE_PROBE?: string;
  readonly VITE_REQUIRE_AI_POLICY?: string;
  readonly VITE_CONNECTOR_ORIGINS?: string;
  readonly VITE_CA_ENROLLMENT_TRUST_JSON?: string;
  // The /info locales this build ships (LOLLY_INFO_LOCALES, set through vite.config.js's
  // define); '' means every locale. Read only by lib/info-locales.ts.
  readonly VITE_INFO_LOCALES?: string;
  // Deployment public key (JWK JSON) that vouches for the catalog index and any
  // loadable .lolly instance pack; unset means unsigned/dev. Read only by
  // lib/pack-store.ts (kept in sync with catalog/integrity.ts's PINNED_KEY).
  readonly VITE_CATALOG_PUBLIC_KEY_JWK?: string;
  // `verified` on deployable builds; `unsigned-dev` on local build/preview.
  readonly VITE_CATALOG_TRUST_MODE?: 'verified' | 'unsigned-dev';
  /** '1' offers Connect an AI agent in a production build whose CSP allows ws://127.0.0.1 (plans/289 D1). */
  readonly VITE_LIVE_AGENT?: string;
  // Which app build this is; set by shells/tauri-mobile/vite.config.js, unset on
  // the web. Read only by lib/instance-choice.ts isTauriMobileShell().
  readonly VITE_LOLLY_APP_SHELL?: 'tauri-mobile';
  // '1' on iOS App Store builds (LOLLY_RELEASE_PLATFORM=ios or TAURI_ENV_PLATFORM=ios).
  // Pins the app to its bundled signed tool catalog (Guideline 2.5.2).
  readonly VITE_LOLLY_IOS_APP_STORE?: string;
  // Mobile sign-in registrations (plans/138 Tier D, WP-M1), each unset until the
  // provider app lists the mobile redirect (or, for Google on Android, has an
  // Android client). Read by lib/google-drive.ts,
  // lib/onedrive-send.ts and lib/dropbox-send.ts.
  readonly VITE_GOOGLE_IOS_CLIENT_ID?: string;
  // '1' once an Android OAuth client for tools.lolly.mobile (package name and
  // signing certificate) exists in the Google Cloud project.
  readonly VITE_GOOGLE_ANDROID_SIGN_IN?: string;
  readonly VITE_MS_MOBILE_CLIENT_ID?: string;
  readonly VITE_DROPBOX_MOBILE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/**
 * Vite's `?raw` suffix: the file's text as the default export. Declared for `.css`
 * only, which is the one use in the shell - lib/docs-landing.ts reads
 * styles/parts/docs-landing.css as a string so it can wrap it in `@scope` before
 * injecting it, instead of letting an unscoped sheet loose in the app. A blanket
 * `*?raw` would also swallow typos in ordinary specifiers.
 */
declare module '*.css?raw' {
  const source: string;
  export default source;
}

/**
 * Vite's `?url` suffix: the built asset's URL as the default export. Declared for
 * `.wasm` only, the one use in the shell - bridge/scan.ts loads the zxing-wasm
 * reader binary this way so it is bundled + PWA-precached rather than fetched
 * from a CDN. A blanket `*?url` would swallow typos in ordinary specifiers.
 */
declare module '*.wasm?url' {
  const url: string;
  export default url;
}

declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url' {
  const url: string;
  export default url;
}

/**
 * The rondocode staging bundle as text (`?raw`). lib/rondo-worker.ts hands it to
 * QuickJS, the `vm` execution class; it never runs in the shell's own realm.
 * Named exactly, for the same reason the two suffixes above are narrowed.
 */
declare module '@lolly-tools/rondo/generated/stage.js?raw' {
  const source: string;
  export default source;
}
