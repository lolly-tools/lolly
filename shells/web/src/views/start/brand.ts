// SPDX-License-Identifier: MPL-2.0
/**
 * start: brand.
 *
 * Every function takes the shared `start: StartCtx` first (see context.ts). Sibling
 * calls in this file are direct; a call into another module, and every use of a
 * function as a value (an event listener), goes through `start.<module>.<fn>`. Extracted verbatim
 * from mountStart() by scripts/split-closure.ts.
 */
import { t, tRaw } from '../../i18n.ts';
import { focusWhenViewReady } from '../../components/view-loading.ts';
import { mountBrandEditor } from '../../lib/brand-editor.ts';
import { activeDesignSystemRecord } from '../../lib/design-system/active.ts';
import type { ActiveRecord } from '../../lib/design-system/active.ts';
import { listLogos } from '../../lib/brand-logos.ts';
import { logoWords } from '../../lib/design-system/logo-words.ts';
import { renameDesignSystem } from '../../lib/design-system/manage.ts';
import { mountVersionsRoom } from '../../lib/design-system/rooms/versions.ts';
import { mountCheckpointRecovery } from '../../lib/design-system/checkpoint-recovery.ts';
import { connectedInstance, onConnectedInstance } from '../../lib/brand-page-hosting.ts';
import { readIndex } from '../../lib/design-system/versions-io.ts';
import { playSfx } from '../../lib/sfx.ts';
import { escape as escapeText } from '../../utils.ts';
import { bindOp, type StartCtx } from './context.ts';

export const checkpointBeforeInstall = async (start: StartCtx): Promise<void> => {
  const { studio } = start;
  // Best-effort by design: a first-ever install has no head to snapshot, and a
  // storage failure must never stop the tokens the user asked for from landing.
  try {
    await studio.load();
    await studio.checkpoint(t('Before import'));
  } catch {
    /* nothing to go back to */
  }
};
/** The labels a design system carries until someone gives it a name: the defaults a
 *  first write, an adoption and a new system fall back to (bridge/tokens.ts,
 *  bridge/brand-adoption.ts, lib/design-system/manage.ts). */
const PLACEHOLDER_NAMES = new Set(['My design system', 'My brand']);
/** Asked once per system (plan 320 S5). Device-local, like a dismissed tip: when
 *  storage is unavailable the ask simply comes back on the next visit. */
const askedKey = (id: string): string => `lolly:ds-name-asked:${id}`;
const wasAsked = (id: string): boolean => { try { return localStorage.getItem(askedKey(id)) === '1'; } catch { return false; } };
const markAsked = (id: string): void => { try { localStorage.setItem(askedKey(id), '1'); } catch { /* asked again next visit */ } };

/** Rename a design system from the studio: the header field and the ask both do. */
const renameSystem = (start: StartCtx, id: string, label: string): Promise<void> =>
  renameDesignSystem(start.host as unknown as Parameters<typeof renameDesignSystem>[0], id, label);

/** The document title from a pending tray candidate, or the words the placed logo spells out. */
async function suggestedName(start: StartCtx): Promise<string> {
  const fromTray = start.tray?.list().find((c) => c.type === 'name' && c.state === 'pending' && c.value.trim());
  if (fromTray) return fromTray.value.trim();
  let slots: Awaited<ReturnType<typeof listLogos>> = [];
  try { slots = await listLogos(start.host); } catch { return ''; }
  try {
    // A mark kept from the shipped system was not placed by the person.
    const placed = slots.filter(s => !s.shipped);
    const svg = placed.find(s => s.format === 'svg' && s.identity === 'default' && /primary/.test(s.variant))
      ?? placed.find(s => s.format === 'svg');
    return svg ? logoWords(await (await fetch(svg.url)).text()) : '';
  } catch { return ''; } finally {
    for (const s of slots) URL.revokeObjectURL(s.url);
  }
}

export function wireRegistry(start: StartCtx): void {
  void refreshName(start);
}

/**
 * The "Editing <name>" line, and the one-time ask under it (plan 320 S5).
 *
 * The name is editable HERE, alongside the actual brand editor. Profile owns
 * switching and destructive management; it deliberately no longer carries a
 * second, disconnected rename affordance.
 *
 * A system of the person's own that still carries a placeholder name gets
 * asked, once, what it is called, with the words its logo spells out filled in.
 * The first edit is what creates that system, so the studio calls this again
 * after each edit until the name is settled, and then never again.
 */
export async function refreshName(start: StartCtx): Promise<void> {
  const { focusDsName, host, viewEl } = start;
  const rec = await activeDesignSystemRecord(host).catch(() => null);
  const line = viewEl.querySelector<HTMLElement>('[data-start-ds]');
  if (!line || !rec) return; // no registry - the line stays hidden
  if (line.dataset.rec !== `${rec.id}\n${rec.label}\n${rec.locked}`) {
    line.dataset.rec = `${rec.id}\n${rec.label}\n${rec.locked}`;
    paintNameLine(start, rec);
  }
  const own = rec.source.kind !== 'shipped' && !rec.locked;
  if (own && focusDsName) markAsked(rec.id); // arrived to rename: that IS the ask
  const ask = own && PLACEHOLDER_NAMES.has(rec.label) && !wasAsked(rec.id);
  start.nameSettled = own && !ask;
  if (!ask) { viewEl.querySelector('[data-start-ds-ask]')?.remove(); return; }
  const suggestion = await suggestedName(start);
  if (!line.isConnected) return;
  // Read after the wait: edits arrive in bursts, and each one runs this, so the
  // ask another run has just put up is the one to update.
  const open = viewEl.querySelector<HTMLFormElement>('[data-start-ds-ask]');
  if (open?.dataset.rec === rec.id) {
    // A logo placed while the ask is up improves the suggestion, unless the
    // person has started typing their own.
    const field = open.querySelector<HTMLInputElement>('[data-start-ds-ask-name]');
    if (field && suggestion && field.value === (open.dataset.suggested ?? '')) { field.value = suggestion; open.dataset.suggested = suggestion; }
    return;
  }
  open?.remove();
  // Under the bar, in its own slot: the bar's one line has no room for a form.
  (viewEl.querySelector<HTMLElement>('[data-start-ds-ask-slot]') ?? line).append(nameAsk(start, rec, suggestion));
}

function paintNameLine(start: StartCtx, rec: ActiveRecord): void {
  const { focusDsName, viewEl } = start;
  const line = viewEl.querySelector<HTMLElement>('[data-start-ds]');
  if (!line) return;
  // The bar's title. Switching lives in the bar's More menu now (plan 336 P1).
  line.innerHTML = rec.locked
    ? `<span class="ds-bar-name-text">${escapeText(rec.label)}</span> <span class="start-ds-lock">${t('read-only')}</span>`
    : `<input class="field-input start-ds-name" data-start-ds-name value="${escapeText(rec.label)}" maxlength="80" autocomplete="off" spellcheck="false" aria-label="${escapeText(t('Design system name'))}" title="${escapeText(t('Design system name'))}">`;
  line.hidden = false;
  // The page heading carries the name too (navigation.ts): a field is no heading.
  const heading = viewEl.querySelector<HTMLElement>('[data-start-ds-heading]');
  if (heading) heading.textContent = ` ${rec.label}`;
  const nameInput = line.querySelector<HTMLInputElement>('[data-start-ds-name]');
  // Enter keeps the name and Escape puts the old one back; both leave the field.
  nameInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); nameInput.value = rec.label; nameInput.blur(); }
  });
  nameInput?.addEventListener('change', async () => {
    const label = nameInput.value.trim();
    if (!label) {
      nameInput.value = rec.label;
      return;
    }
    try {
      await renameSystem(start, rec.id, label);
      nameInput.value = label;
      document.title = `${label} · Lolly`;
      start.exporting.showNote(t('Design system name saved.'));
      // A name typed here answers the ask as well.
      markAsked(rec.id);
      void refreshName(start);
    } catch (err) {
      nameInput.value = rec.label;
      start.exporting.showNote(String((err as { message?: unknown })?.message ?? err), true);
    }
  });
  if (focusDsName)
    queueMicrotask(() => focusWhenViewReady(() => {
      nameInput?.focus();
      nameInput?.select();
    }));
}

function nameAsk(start: StartCtx, rec: ActiveRecord, suggestion: string): HTMLFormElement {
  const form = document.createElement('form');
  form.className = 'start-ds-ask';
  form.dataset.startDsAsk = '';
  form.dataset.rec = rec.id;
  form.dataset.suggested = suggestion;
  form.innerHTML = `
    <label class="start-ds-ask-q" for="start-ds-ask-name">${t('What is this design system called?')}</label>
    <div class="start-ds-ask-row">
      <input id="start-ds-ask-name" class="field-input" data-start-ds-ask-name maxlength="80" autocomplete="off" spellcheck="false" placeholder="${escapeText(t('Your brand or organisation'))}" value="${escapeText(suggestion)}">
      <button type="submit" class="be-cta is-active">${t('Save name')}</button>
      <button type="button" class="be-btn" data-start-ds-ask-later>${t('Not now')}</button>
    </div>
    <p class="start-ds-ask-hint">${t('You see this name here, and it goes on the file you share with colleagues.')}</p>`;
  const field = form.querySelector<HTMLInputElement>('[data-start-ds-ask-name]')!;
  const done = (): void => {
    markAsked(rec.id);
    start.nameSettled = true;
    form.remove();
    start.viewEl.querySelector<HTMLInputElement>('[data-start-ds-name]')?.focus();
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const label = field.value.trim();
    if (!label) { field.focus(); return; }
    try {
      await renameSystem(start, rec.id, label);
    } catch (err) {
      start.exporting.showNote(String((err as { message?: unknown })?.message ?? err), true);
      return;
    }
    document.title = `${label} · Lolly`;
    playSfx('saveProfile');
    start.exporting.showNote(t('Design system name saved.'));
    done();
    void refreshName(start);
  });
  form.querySelector('[data-start-ds-ask-later]')?.addEventListener('click', done);
  return form;
}

export async function mountEditor(start: StartCtx): Promise<void> {
  const { editorMount, host, overviewPanel, shell, studio, tray } = start;
  try {
    start.editor = await mountBrandEditor(
      editorMount,
      host as unknown as Parameters<typeof mountBrandEditor>[1],
      {
        tray,
        // An edit a closed tab never finished saving: the choice sits under the system's
        // name, in view whichever room is open, and a put-back edit gets a note.
        journalSlot: () => start.viewEl.querySelector<HTMLElement>('[data-start-ds-ask-slot]'),
        onJournalRestored: () => start.exporting.showNote(t("Restored the changes that hadn't finished saving.")),
        onChange: () => {
          if (!shell.isConnected) return;
          // The first colour, face or mark furnishes the system, so the foot's
          // export actions appear on the edit that did it - before the early return
          // below, because that edit is usually made in a room with the Overview
          // panel hidden. One keyed read while unfurnished, then nothing.
          start.rooms.refreshFurnished();
          // The first edit creates the person's own system, which is when the
          // one-time name ask can appear. Settled names cost nothing further.
          if (!start.nameSettled) void start.brand.refreshName();
          // Only a VISIBLE Overview re-reads - the same rule the room applies to
          // its own palette subscription (lib/design-system/rooms/overview.ts).
          // This callback runs on every commit, and one refresh walks the whole
          // system: the tokens doc, its colours, four font-family reads, and a
          // logo listing that mints and revokes an object URL per slot. A hidden
          // panel is caught by the refresh selectRoom() runs on entry.
          if (overviewPanel.hidden) return;
          start.overview?.refresh();
        },
        // The durable half of the room's undo (plan 97 section 6): the editor's own stack
        // is session-only, so a destructive action also asks the host for a named
        // checkpoint. Same shape as checkpointBeforeInstall, with the label the
        // room supplies. Best-effort - a first-ever edit has no head to snapshot.
        checkpoint: async (label) => {
          try {
            await studio.load();
            await studio.checkpoint(label);
          } catch {
            /* nothing to go back to */
          }
        },
        // Beat 0's "or bring a file" - the same picker the rail's "Add from…"
        // opens, on its source list (plan 182 section 3a).
        openImport: async () => {
          await start.importReady;
          if (!shell.isConnected) return;
          start.sources.openImport();
          playSfx('click');
        },
        // "From an image" beside the add row. THIS view owns the image pipeline
        // (the source picker's image tile runs the same call), so the room asks
        // for it rather than carrying a second copy - plan 182 section 5.3.
        scanImage: async (file) => {
          await start.importReady;
          if (!shell.isConnected) return;
          start.sources.openImport('image');
          void start.images.scanImageFile(file, start.sources.srcNote);
        },
      }
    );
  } catch (err) {
    const error = document.createElement('p');
    error.className = 'be-err';
    error.textContent = tRaw('Couldn’t open the brand editor: {error}', { error: String((err as { message?: unknown })?.message ?? err) });
    editorMount.replaceChildren(error);
  }
}

export function wireRecoveryAndVersions(start: StartCtx): void {
  const { host, shell, studio, versionsPanel, viewEl } = start;
  // ── Versions (plan 97 section 6a, M7) ───────────────────────────────────────────────
  // The panel writes the head through THIS studio, so publish, activate and
  // restore land on the same undo stack as every other edit and repaint chrome
  // through the same afterInstall. Version payloads never come through here -
  // they go to installUserTokens with an explicit slug, which is where
  // immutability is enforced (lib/design-system/versions-io.ts).
  const versionsCtx = {
    host: host as unknown as Parameters<typeof mountVersionsRoom>[1]['host'],
    // load() first, every time. The rooms install through their own path, so the
    // studio's in-memory head goes stale the moment a colour is edited - and the
    // undo entry is a snapshot of THAT. Without the re-read, undoing a publish
    // would step back to the document this view mounted with and quietly drop
    // every edit made since.
    install: async (doc: unknown, action: string) => {
      await studio.load();
      await studio.install(doc, action);
    },
    // No `label`: every head write here goes through `install` above, and a
    // hard-coded name on the fallback path would rename whatever the user calls
    // their design system on the next publish or activate. The chokepoint keeps
    // the existing name when a write does not supply one (bridge/tokens.ts).
    undo: () => studio.undo(),
    notify: start.exporting.showNote,
    // The sheets load on the press: neither belongs on the studio's first paint.
    openBrandPage: () => {
      void import('../../lib/design-system/brand-page-sheet.ts').then(m => m.openBrandPageSheet(host), () => start.exporting.showNote(t('Could not open this. Please try again.'), true));
    },
    openConnectAgent: () => {
      void import('../../lib/design-system/connect-agent-sheet.ts').then(m => m.openConnectAgentSheet(host), () => start.exporting.showNote(t('Could not open this. Please try again.'), true));
    },
    // The row shows only while the instance still says this person may send.
    instanceHost: () => start.instanceEdit && connectedInstance()?.brandEdits ? start.instanceEdit.instanceEdit?.host ?? null : null,
    openInstanceEdit: () => { void openInstanceEdit(start); },
  }; start.versionsCtx = versionsCtx;
  start.recovery = null as StartCtx['recovery'];
  viewEl.querySelector('[data-start-recovery]')?.addEventListener('click', () => {
    if (start.recovery?.el.isConnected) return;
    start.recovery = mountCheckpointRecovery(studio, async () => {
      if (!shell.isConnected) return;
      await start.editor?.reload();
      await start.exporting.refreshHead();
      start.overview?.refresh();
      start.versions?.refresh();
      start.rooms.refreshFurnished();
    }, host);
  });
  // The panel is built the first time it is opened, and it reads on mount - so
  // this is both the lazy mount and the re-entry refresh.
  start.openVersions = (): void => {
    if (start.versions) start.versions.refresh();
    else start.versions = mountVersionsRoom(versionsPanel, versionsCtx);
  };
  if (start.activeArea === 'versions') start.openVersions(); // arrived by deep link
  // Whether to OFFER the rail entry, resolved once: has anything been PUBLISHED?
  // The version index the head document carries, not "does a design system
  // exist" - the second answer is true one colour into a blank brand, which is how
  // the entry ended up on the first-run face (plans/137 B2). Until the first publish, the
  // quiet "Versions & publishing" line under the export actions is the way in.
  // The head is already memoised by the tokens bridge, so this reads no more than
  // hasPublishableSystem did, and never on a render or an export path.
  // A copy that goes back to an instance sends from this room, so it is there from the start.
  start.versionsOffered ||= !!start.instanceEdit;
  void readIndex(versionsCtx)
    .then((index) => {
      if (!shell.isConnected) return;
      // ||=, not =: a `?area=versions` arrival has already latched the entry on,
      // and a late "nothing published yet" must not take it away underneath.
      start.versionsOffered ||= index.versions.length > 0;
      start.rooms.syncVersionsEntry();
    })
    .catch(() => {
      /* undiscoverable storage - the entry stays hidden */
    });
}

/** Make or reopen the copy that goes back to the instance, and open the studio on that copy. */
export async function editForInstance(start: StartCtx, say: (message: string) => void): Promise<void> {
  const hosting = connectedInstance()?.brandEdits;
  if (!hosting) return;
  try {
    const [{ startInstanceEdit }, { switchDesignSystem }] = await Promise.all([
      import('../../lib/design-system/instance-edit.ts'),
      import('../../lib/design-system/switch.ts'),
    ]);
    const copy = await startInstanceEdit(start.host, hosting);
    await switchDesignSystem(start.host, copy.id, { route: 'start' });
  } catch (error) {
    say(error instanceof Error ? error.message : t('Could not open this. Please try again.'));
  }
}

/** The Send to {host} sheet, for the copy open in this studio. */
export async function openInstanceEdit(start: StartCtx): Promise<void> {
  const hosting = connectedInstance()?.brandEdits;
  if (!hosting || !start.instanceEdit) return;
  try {
    const { openInstanceEditSheet } = await import('../../lib/design-system/instance-edit-sheet.ts');
    await openInstanceEditSheet(start.host, start.instanceEdit, hosting);
    start.versions?.refresh();
  } catch { start.exporting.showNote(t('Could not open this. Please try again.'), true); }
}

/** One plain line says what reaches the instance from this copy, with the button that sends the copy. */
export function wireInstanceEditLine(start: StartCtx): void {
  const line = start.viewEl.querySelector<HTMLElement>('[data-ds-instance-line]');
  const record = start.instanceEdit;
  if (!line || !record?.instanceEdit) return;
  const host = record.instanceEdit.host;
  const paint = (): void => {
    if (!line.isConnected) { stop(); return; }
    const canSend = !!connectedInstance()?.brandEdits;
    line.hidden = !canSend;
    if (!canSend) { line.replaceChildren(); return; }
    const text = document.createElement('span');
    text.textContent = tRaw('Editing for {host}. Colours, colour roles and the brand page address go there when you send. Everything else stays on this device.', { host });
    const send = document.createElement('button');
    send.type = 'button';
    send.className = 'be-btn ds-instance-send';
    send.textContent = tRaw('Send to {host}', { host });
    send.addEventListener('click', () => { void openInstanceEdit(start); });
    line.replaceChildren(text, send);
  };
  const stop = onConnectedInstance(paint);
  paint();
}

export function brandOps(start: StartCtx) {
  return {
    checkpointBeforeInstall: bindOp(start, checkpointBeforeInstall),
    wireRegistry: bindOp(start, wireRegistry),
    refreshName: bindOp(start, refreshName),
    mountEditor: bindOp(start, mountEditor),
    wireRecoveryAndVersions: bindOp(start, wireRecoveryAndVersions),
    editForInstance: bindOp(start, editForInstance),
    wireInstanceEditLine: bindOp(start, wireInstanceEditLine),
  };
}
