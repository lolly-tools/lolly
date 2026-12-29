// SPDX-License-Identifier: MPL-2.0
/**
 * Instance sheet - point this installed shell at a remote Lolly deployment
 * (or back to what's bundled), and optionally pull your data across from a
 * portable backup at the same time. Built on mountModal (components/modal.ts
 * - Escape/backdrop dismissal, focus containment, teardown) with the shared
 * `.modal-*` / `.btn--*` / `.field-input` / `.note` chrome already global
 * (dialogs.css / buttons.css / components.css) - only the sheet's own layout
 * (choice cards, field rows, probe/summary lines) gets its own small sheet
 * (styles/parts/instance-sheet.css, imported below like welcome.css).
 *
 * Opened from Settings, Workspace (views/workspace-settings.ts), any time, and from a
 * design system that turns out to sit behind a sign-in (design-systems-card.ts). The Tauri
 * shells used to open it on first launch too; plan 320 D2 retired that, so the
 * app boots local and this sheet is where someone connects when they need to.
 *
 * The instance base itself (getInstanceBase/setInstanceBase/instanceFetch/
 * normalizeInstanceBase) lives in lib/instance.ts, a fixed contract from the
 * parallel core package - this module only adds the UI.
 *
 * Connecting to another instance is a trust decision, not just a URL field:
 * a connected instance's tool code runs exactly like a bundled tool's (same
 * hooks.js execution model - see runtime.ts's own header on that). The sheet
 * says so plainly rather than burying it; there is no technical sandbox
 * behind that sentence yet.
 */
import '../styles/parts/instance-sheet.css';
import { t, tRaw } from '../i18n.ts';
import { addressProblemText, connectTrustWarning } from '../lib/connect-trust.ts';
import { escape, NAV_EVENTS } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { announce } from '../a11y.ts';
import { historySettled } from '../lib/overlay-back.ts';
import { flushAddressWrites } from '../lib/url-state.ts';
import { mountModal } from './modal.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { getInstanceBase, initInstanceBase, setInstanceBase, setInstanceCatalogKeyId, instanceFetch, suspendedInstanceBase, toolsAreBundled } from '../lib/instance.ts';
import type { CompanionHost } from '../lib/design-system/companions.ts';
import { askInstanceKeyId, shortKeyId } from '../catalog/instance-key.ts';
import { extractWorkspaceInviteInput, probeConnection, isAccountInstance, workspaceAppUrl, type ProbeOutcome, type ProbedInstance } from '../lib/instance-probe.ts';
import { wireDeviceCodeSignIn } from '../org/device-sign-in.ts';
import { jsonBody, safeFetch } from '../lib/instance-json.ts';
import { exportBackup, importBackup, MAX_RESTORE_TOTAL_BYTES } from '../data-transfer.ts';
import { getHostRef } from '../lib/host-ref.ts';
import { backupImportLine } from '../lib/backup-summary.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';


// validateInstanceUrl / shapeProbeResult (the pure URL-validation and probe-
// shaping logic) live in lib/instance-probe.ts - unit-tested there, in
// instance-sheet.test.ts, with no DOM/CSS dependency (see that file's header).

/**
 * Read a fetched backup's body capped at `MAX_RESTORE_TOTAL_BYTES` - the same
 * ceiling data-transfer.ts's own zip-bomb guard applies to the INFLATED
 * contents, applied here to the raw (still-compressed) download too, so a
 * hostile/oversized/never-ending response can't be buffered into memory before
 * that guard ever gets a chance to run. Aborts mid-stream once the cap is
 * exceeded (never buffer-then-check) - same discipline as the Android share
 * intake's readShareCapped. Falls back to a plain arrayBuffer() read when the
 * response has no body stream to read incrementally (defensive; every real
 * fetch/instanceFetch response has one).
 */
async function readCapped(resp: Response): Promise<ArrayBuffer> {
  const declared = Number(resp.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_RESTORE_TOTAL_BYTES) {
    throw new Error(t('That backup is too large to import ({size}).', { size: `${Math.round(declared / (1024 * 1024))} MB` }));
  }
  const reader = resp.body?.getReader();
  if (!reader) return resp.arrayBuffer();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESTORE_TOTAL_BYTES) {
      await reader.cancel().catch(() => { /* best-effort */ });
      throw new Error(t('That backup is too large to import.'));
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
  return out.buffer;
}

function probeErrorMessage(outcome: Extract<ProbeOutcome, { ok: false }>): string {
  if (outcome.reason === 'busy') return t('That instance is busy. Try again in a moment.');
  if (outcome.reason === 'http') return t('That instance responded with an error ({status}).', { status: outcome.status });
  if (outcome.reason === 'parse') return t("Couldn't read that instance's response.");
  return t("That doesn't look like a Lolly catalogue (no tools list).");
}

// ── The sheet itself ─────────────────────────────────────────────────────────

type Step =
  | { kind: 'choose' }
  | { kind: 'connect'; url: string; error?: string; probing: boolean; probed?: ProbedInstance; keyId?: string; resumeTarget?: string; exportNote?: string; exporting?: boolean }
  | { kind: 'account'; name: string; resumeTarget?: string }
  | { kind: 'import'; url: string; busy: boolean; error?: string; summary?: string };

/**
 * Open the instance sheet. Resolves once the user is done - any way (Escape,
 * backdrop, or reaching the end of the flow). Callers that show a status
 * (profile.ts) should just re-render afterwards, reading getInstanceBase()
 * fresh; nothing here reports which path the user took beyond that.
 *
 * `start: 'connect'` opens straight at the address step, for a browser, where the
 * bundled choice means nothing; Back then closes the sheet.
 * `url` fills the address in, for a caller that already has the address the person typed.
 * `check` starts the check of that address at once, in the apps only (in a browser the
 * same button leaves the page), so the instance's key is on screen with no tap. The key
 * is still accepted only by "Use this instance".
 */
export function openInstanceSheet(host: Pick<HostV1, 'log'>, opts: { start?: 'connect'; url?: string; check?: boolean } = {}): Promise<void> {
  const startAtConnect = opts.start === 'connect';
  return new Promise((resolve) => {
    let step: Step = startAtConnect ? { kind: 'connect', url: opts.url ?? '', probing: false } : { kind: 'choose' };
    let reloadOnClose = false;
    let stopSignIn: (() => void) | undefined;
    // The web shell's host carries the design system registry beside the bridge's own surface.
    const own = host as unknown as Partial<CompanionHost>;
    const useServerBrand = async (): Promise<void> => {
      await own.designSystems?.setActive('shipped');
    };

    const keepBundledDesignSystem = async (): Promise<void> => {
      if (!own.designSystems || !own.assets) return;
      try {
        const m = await import('../lib/design-system/companions.ts');
        await m.keepShippedDesignSystem(own as CompanionHost);
      } catch (e) { host.log('warn', 'The bundled design system was not kept', { error: String(e) }); }
    };

    const modal = mountModal<void>(renderStep(), {
      className: 'instance-sheet',
      ariaLabel: t('Workspace'),
      initialFocus: (el) => el.querySelector<HTMLElement>('[data-act="choose-bundled"], #instance-url') ?? el.querySelector<HTMLElement>('button, input'),
      onClose: async () => {
        stopSignIn?.();
        NAV_EVENTS.forEach(ev => window.removeEventListener(ev, onNav));
        if (reloadOnClose) { await historySettled(); location.reload(); }
        resolve();
      },
    });
    const onNav = (): void => modal.close();
    NAV_EVENTS.forEach(ev => window.addEventListener(ev, onNav));

    function repaint(focusSel?: string): void {
      if (!modal.el.isConnected) return; // already closed (e.g. a navigation mid-async-op)
      modal.el.innerHTML = renderStep();
      if (focusSel) modal.el.querySelector<HTMLElement>(focusSel)?.focus();
    }

    function renderStep(): string {
      if (step.kind === 'choose') return renderChoose();
      if (step.kind === 'connect') return renderConnect(step);
      if (step.kind === 'account') return `<h2 class="modal-title">${t('Sign in to {name}', { name: step.name })}</h2>
        <p class="modal-msg">${t('Sign in to load your brand, team projects and shared sessions.')}</p><div data-instance-sign-in></div>`;
      return renderImport(step);
    }

    function renderChoose(): string {
      const current = getInstanceBase();
      return `
        <h2 class="modal-title">${toolsAreBundled() ? t('Workspace') : t('Where should Lolly get its tools?')}</h2>
        <div class="instance-choices">
          <button type="button" class="instance-choice" data-act="choose-bundled">
            <span class="instance-choice-icon">${icon('package', { size: 20 })}</span>
            <span>
              <span class="instance-choice-title">${toolsAreBundled() ? t('Use Lolly without a workspace') : t('Use what is bundled with this app')}</span>
              <span class="instance-choice-sub">${toolsAreBundled() ? t('Your work stays on this device. Works offline, no account.') : t('The tools shipped in this install. Works offline, no setup.')}</span>
            </span>
          </button>
          <button type="button" class="instance-choice" data-act="choose-connect">
            <span class="instance-choice-icon">${icon('link', { size: 20 })}</span>
            <span>
              <span class="instance-choice-title">${t('Connect to your workspace')}</span>
              <span class="instance-choice-sub">${toolsAreBundled() ? t('Sign in to open shared projects, files and your organisation’s design system.') : t('Point this app at another Lolly deployment for its catalogue and tools.')}</span>
            </span>
          </button>
        </div>
        <p class="note note--warning">${escape(connectTrustWarning())}</p>
        ${current ? `<p class="modal-msg">${t('Currently connected to {base}.', { base: current })}</p>` : ''}
      `;
    }

    function renderConnect(s: Extract<Step, { kind: 'connect' }>): string {
      // The instance card (plans/34 wave 1a server-side): what the deployment
      // says about itself before anyone signs in. Absent for a plain Lolly
      // deployment - the tool count line is then the whole story, as before.
      const m = s.probed?.manifest;
      const card = m?.found
        ? `<div class="instance-probe instance-probe--ok" style="text-align:left">
            <strong>${escape(m.name)}</strong>
            ${m.accessMode === 'gated' || m.accessMode === 'per-tool'
              ? `<div>${m.providerName
                  ? t('Sign-in required (via {provider}).', { provider: m.providerName })
                  : t('Sign-in required.')}</div>`
              : ''}
            ${m.engineVersion ? `<div>${t('Serves engine {version}.', { version: m.engineVersion })}</div>` : ''}
            ${s.keyId ? `<div>${t('Signs its tools with its own key: {key}', { key: `<code>${escape(shortKeyId(s.keyId))}</code>` })}</div>` : ''}
            ${m.packUrl ? `<div>${t('Offers a setup pack - your organisation may have sent you its .lolly file directly.')}</div>` : ''}
          </div>`
        : '';
      const probe = s.probed
        ? `${card}${s.probed.toolCount === null ? '' : `<p class="instance-probe instance-probe--ok">${t('✓ Found {n} tools at {base}.', { n: s.probed.toolCount, base: s.probed.base })}</p>`}`
        : '';
      const err = s.error ? `<p class="instance-probe instance-probe--err">${escape(s.error)}</p>` : '';
      const exportNote = s.exportNote ? `<p class="instance-summary">${escape(s.exportNote)}</p>` : '';
      const exportRow = !isTauriShell()
        ? `<div class="instance-export-helper">
            <button type="button" class="btn btn--sm btn--ghost" data-act="connect-export-local"${s.exporting ? ' disabled' : ''}>${icon('download', { size: 16 })} ${s.exporting ? t('Exporting…') : t('Export local sessions to bring along')}</button>
            ${exportNote}
          </div>`
        : '';
      return `
        <h2 class="modal-title">${t('Connect to your workspace')}</h2>
        <p class="modal-msg">${isTauriShell() ? t('Enter a workspace domain, address, or invite link.') : t('Paste a workspace domain, URL, or invite link. The browser opens that workspace so you can sign in and continue.')}</p>
        <div class="instance-field-row">
          <input type="text" class="field-input field-input--mono" id="instance-url" aria-label="${escape(t('Workspace address'))}" placeholder="lolly.example.com" value="${escape(s.url)}" inputmode="url" enterkeyhint="go" autocomplete="url" autocapitalize="off" autocorrect="off" spellcheck="false">
        </div>
        ${err}${probe}${exportRow}
        <p class="note note--warning">${escape(connectTrustWarning())}</p>
        <div class="modal-actions">
          <button type="button" class="btn" data-act="connect-back">${startAtConnect ? t('Cancel') : t('Back')}</button>
          ${s.probed
            ? `<button type="button" class="btn btn--primary" data-act="connect-confirm"${s.probing ? ' disabled' : ''}>${isAccountInstance(s.probed.manifest) ? t('Continue to sign in') : t('Use this instance')}</button>`
            : `<button type="button" class="btn btn--primary" data-act="connect-probe"${s.probing ? ' disabled' : ''}>${s.probing ? t('Checking…') : isTauriShell() ? t('Check & connect') : t('Open this instance')}</button>`}
        </div>
      `;
    }

    function renderImport(s: Extract<Step, { kind: 'import' }>): string {
      const err = s.error ? `<p class="instance-probe instance-probe--err">${escape(s.error)}</p>` : '';
      const summary = s.summary ? `<p class="instance-summary">${escape(s.summary)}</p>` : '';
      return `
        <h2 class="modal-title">${t('Import your data (optional)')}</h2>
        <p class="modal-msg">${t('Bring your saved sessions, images and profile across from a Lolly backup zip - from a link, or a file on this device.')}</p>
        <div class="instance-field-row">
          <input type="url" class="field-input field-input--mono" id="instance-import-url" placeholder="https://…/LollyTools-backup.zip" value="${escape(s.url)}" inputmode="url" autocomplete="off" spellcheck="false">
          <button type="button" class="btn" data-act="import-url"${s.busy ? ' disabled' : ''}>${t('Fetch')}</button>
        </div>
        <div class="instance-import-or">${t('or')}</div>
        <div class="modal-actions" style="justify-content:flex-start">
          <button type="button" class="btn" data-act="import-file"${s.busy ? ' disabled' : ''}>${t('Choose a file…')}</button>
          <input type="file" id="instance-import-file" accept=".zip,application/zip" hidden>
        </div>
        ${err}${summary}
        <div class="modal-actions">
          <button type="button" class="btn btn--primary" data-act="import-done">${s.summary ? t('Done') : t('Skip')}</button>
        </div>
      `;
    }

    function goImportStep(): void {
      step = { kind: 'import', url: '', busy: false };
      // Seeding focus into the URL field pops the soft keyboard over the sheet
      // before any intent to type (seen on the Android first run); touch users
      // tap the field themselves. Mirrors search-bar.ts's fine-pointer gate.
      repaint(window.matchMedia?.('(pointer: fine)').matches ? '#instance-import-url' : undefined);
    }

    async function runImport(bytes: ArrayBuffer): Promise<void> {
      if (step.kind !== 'import') return;
      step = { ...step, busy: true, error: undefined };
      repaint();
      try {
        const summary = await importBackup(
          { host: host as unknown as Parameters<typeof importBackup>[0]['host'], storage: localStorage },
          bytes,
        );
        const line = backupImportLine(summary)
          + (summary.failedAssets ? ` · ${t('{n} assets could not be restored. Keep your backup.', { n: summary.failedAssets })}` : '')
          + (summary.skipped ? ` · ${t('{n} unsupported backup parts skipped', { n: summary.skipped })}` : '');
        announce(line, summary.failedAssets || summary.failedHistory ? { assertive: true } : undefined);
        if (step.kind === 'import') step = { ...step, busy: false, summary: line };
      } catch (e) {
        if (step.kind === 'import') step = { ...step, busy: false, error: e instanceof Error ? e.message : String(e) };
      }
      repaint();
    }

    modal.el.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const act = target?.closest<HTMLElement>('[data-act]')?.dataset.act;
      if (!act) return;

      if (act === 'choose-bundled') {
        void (async () => {
          await initInstanceBase();
          if (!modal.el.isConnected) return;
          // An instance set aside for this page load is still the saved choice.
          if (getInstanceBase() || suspendedInstanceBase()) { await setInstanceBase(null); reloadOnClose = true; }
          await useServerBrand();
          goImportStep();
        })();
        return;
      }
      if (act === 'choose-connect') { step = { kind: 'connect', url: '', probing: false }; repaint('#instance-url'); return; }
      if (act === 'connect-back') { if (startAtConnect) { modal.close(); return; } step = { kind: 'choose' }; repaint(); return; }

      if (act === 'connect-export-local') {
        if (step.kind !== 'connect' || step.exporting) return;
        const currentUrl = modal.el.querySelector<HTMLInputElement>('#instance-url')?.value ?? step.url;
        step = { ...step, url: currentUrl, exporting: true, exportNote: undefined, error: undefined };
        repaint();
        void exportLocalBackup(host).then((note) => {
          if (step.kind === 'connect') { step = { ...step, exporting: false, exportNote: note }; repaint(); }
        }, (err: unknown) => {
          if (step.kind === 'connect') { step = { ...step, exporting: false, error: err instanceof Error ? err.message : String(err) }; repaint(); }
        });
        return;
      }

      if (act === 'connect-probe') {
        if (step.kind !== 'connect') return;
        const raw = modal.el.querySelector<HTMLInputElement>('#instance-url')?.value ?? '';
        const valid = extractWorkspaceInviteInput(raw);
        if (!valid.ok) { step = { ...step, url: raw, error: addressProblemText(valid.reason), probed: undefined }; repaint('#instance-url'); return; }
        const resumeTarget = valid.resumePathOrHash || location.hash;
        if (!isTauriShell()) {
          // Navigation works even when CSP or CORS prevents discovery from this origin.
          flushAddressWrites(); // the workspace opens on the latest address
          location.assign(workspaceAppUrl(valid.base, resumeTarget));
          return;
        }
        step = { ...step, url: raw, error: undefined, probing: true, probed: undefined, resumeTarget: valid.resumePathOrHash };
        repaint();
        void (async () => {
          try {
            const outcome = await probeConnection(valid.base);
            // In the apps, the key the instance signs its tools with: shown before the
            // choice is made, and accepted with the choice (catalog/instance-key.ts).
            const keyId = outcome.ok && isTauriShell() ? await askInstanceKeyId(valid.base, (url, init) => instanceFetch(url, init), 6000) : '';
            if (step.kind !== 'connect' || !modal.el.isConnected) return;
            step = outcome.ok
              ? { ...step, probing: false, probed: outcome.instance, ...(keyId ? { keyId } : {}) }
              : { ...step, probing: false, error: probeErrorMessage(outcome) };
          } catch (e) {
            if (step.kind !== 'connect') return;
            step = { ...step, probing: false, error: e instanceof Error ? e.message : String(e) };
          }
          repaint();
        })();
        return;
      }

      if (act === 'connect-confirm') {
        if (step.kind !== 'connect' || !step.probed || step.probing) return;
        const { base, manifest } = step.probed;
        const acceptedKeyId = step.keyId ?? '';
        const resumeTarget = step.resumeTarget || location.hash;
        step = { ...step, probing: true, error: undefined };
        repaint();
        void (async () => {
          try {
            if (isAccountInstance(manifest) && !isTauriShell()) {
              // Login cookies, private catalog reads and sockets belong to this origin.
              flushAddressWrites(); // the workspace opens on the latest address
              location.assign(workspaceAppUrl(base, resumeTarget));
              return;
            }
            // Finish the persisted read before writing the choice or a new session.
            await initInstanceBase();
            if (!modal.el.isConnected) return;
            // The design system this app came with stays on the device beside the instance's.
            if (!getInstanceBase()) await keepBundledDesignSystem();
            await setInstanceBase(base);
            // The key shown above is the one key this app will take this instance's
            // tools from; with none shown, the app keeps to the key it was built with.
            await setInstanceCatalogKeyId(acceptedKeyId || null);
            reloadOnClose = true;
            if (!modal.el.isConnected) { if (reloadOnClose) location.reload(); return; }
            if (isAccountInstance(manifest) && manifest.found) {
              const session = await jsonBody<{ kind?: string }>(await safeFetch('/api/auth/session', undefined, 6000));
              if (!modal.el.isConnected) return;
              const applyResume = (): void => { if (resumeTarget.startsWith('#/')) location.hash = resumeTarget; };
              if (session?.kind === 'member') { await useServerBrand(); applyResume(); modal.close(); return; }
              step = { kind: 'account', name: manifest.name, ...(resumeTarget ? { resumeTarget } : {}) };
              repaint();
              const slot = modal.el.querySelector<HTMLElement>('[data-instance-sign-in]')!;
              // Pressing "Continue to sign in" was the request, so the code and the browser follow at once.
              stopSignIn = wireDeviceCodeSignIn(slot, async () => { await useServerBrand(); applyResume(); modal.close(); }, { start: true });
              return;
            }
            await useServerBrand();
            announce(tRaw('Connected to {base}.', { base }));
            goImportStep();
          } catch (error) {
            if (step.kind === 'connect') step = { ...step, probing: false, error: error instanceof Error ? error.message : String(error) };
            repaint();
          }
        })();
        return;
      }

      if (act === 'import-file') { modal.el.querySelector<HTMLInputElement>('#instance-import-file')?.click(); return; }

      if (act === 'import-url') {
        if (step.kind !== 'import') return;
        const url = modal.el.querySelector<HTMLInputElement>('#instance-import-url')?.value.trim() ?? '';
        if (!url) return;
        void (async () => {
          try {
            const resp = await instanceFetch(url);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            await runImport(await readCapped(resp));
          } catch (e) {
            if (step.kind === 'import') step = { ...step, error: e instanceof Error ? e.message : String(e) };
            repaint();
          }
        })();
        return;
      }

      if (act === 'import-done') { modal.close(); return; }
    });

    // Go on a phone keyboard, and Enter, do what the step's main button does.
    modal.el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.target.id !== 'instance-url') return;
      e.preventDefault();
      const main = modal.el.querySelector<HTMLButtonElement>('.modal-actions .btn--primary');
      if (main && !main.disabled) { e.target.blur(); main.click(); }
    });
    // A changed address is a different server: the one already checked no longer applies.
    modal.el.addEventListener('input', (e) => {
      if (step.kind !== 'connect' || !step.probed || !(e.target instanceof HTMLInputElement) || e.target.id !== 'instance-url') return;
      step = { kind: 'connect', url: e.target.value, probing: false };
      repaint('#instance-url');
      const field = modal.el.querySelector<HTMLInputElement>('#instance-url');
      field?.setSelectionRange(field.value.length, field.value.length);
    });

    if (startAtConnect && opts.check && opts.url && isTauriShell()) {
      modal.el.querySelector<HTMLButtonElement>('[data-act="connect-probe"]')?.click();
    }

    // 'change' bubbles (unlike 'input'), so this delegated listener survives
    // every repaint()'s innerHTML replacement same as the click listener above.
    modal.el.addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      if (input.id !== 'instance-import-file') return;
      const file = input.files?.[0];
      input.value = ''; // let the same file be re-picked later
      if (!file) return;
      void file.arrayBuffer().then(runImport);
    });
  });
}

/** Export local sessions and profile as a backup zip before leaving for a workspace origin. */
export async function exportLocalBackup(host: Pick<HostV1, 'log'>): Promise<string> {
  type ExportHost = Parameters<typeof exportBackup>[0]['host'];
  // The web shell's host carries more than the bridge's own surface.
  const full = host as Partial<HostV1> & { assets?: ExportHost['assets']; state?: ExportHost['state'] };
  if (!full.profile || !full.state || !full.assets) {
    return tRaw('Open Settings to export a backup from this browser.');
  }
  const profileApi = full.profile;
  const { blob, filename, summary } = await exportBackup({
    host: {
      profile: { get: async () => ({ ...(await profileApi.get()) }), set: async () => undefined },
      state: full.state,
      assets: full.assets,
      log: (level, message, meta) => {
        if (level === 'warn' || level === 'error' || level === 'info' || level === 'debug') {
          host.log(level, message, meta && typeof meta === 'object' ? meta : undefined);
        }
      },
    },
    storage: localStorage,
  });
  const downloader = full.export?.download ?? getHostRef()?.export?.download;
  if (!downloader) {
    return tRaw('Open Settings to export a backup from this browser.');
  }
  await downloader(blob, filename);
  return tRaw('Saved {file} ({n} sessions). Import that zip after signing in.', { file: filename, n: summary.sessions });
}

/* isTauriShell lives in lib/instance-choice.ts, a leaf module the boot path can
 * import for ~0 bytes. Re-exported here so the historical import path keeps
 * working. */
export { isTauriShell } from '../lib/instance-choice.ts';
