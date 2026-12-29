// SPDX-License-Identifier: MPL-2.0
/**
 * The tool sidebar's Design system section (plans/319 A4): when to show it, what
 * it opens with, and what a switch has to refresh beside the canvas.
 *
 * A separate module from stage-layout.ts for the reason emoji-section.ts gives:
 * the view's own modules cannot be loaded outside a bundler, and everything here
 * can, with a fake controller and a fake section.
 *
 * The section is chrome, not an input. It sits outside `#tool-inputs` (which
 * renderInputs rewrites on every model change) and it is offered by the design
 * system, not by the tool. A group shows only when switching it changes what this
 * tool draws (plans/319 decision 9): its options resolve a colour the tool reads
 * to different values (lib/theme-relevance.ts). A tool that draws no
 * design-system colour therefore shows no section at all, and the groups the
 * tool's `tokenAxes` ignores never show. The state is the view's one
 * `DocumentThemeController`, so this section and the Design inspector's Document
 * section always show the same choice.
 *
 * A tool can draw the choices among its own inputs instead (manifest
 * `render.themeChoicesAfter`, opts.after): the control, in a node of its own, is
 * placed right after the named input's row, and placed again after every render,
 * since renderInputs rewrites the panel each time. The separate section then
 * stays hidden. When the input is not drawn, the control goes back to the
 * separate section.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ColorSwatchOption } from '../../components/color-field.ts';
import type { DocumentThemeController, DocumentThemeGroup } from '../../lib/document-theme.ts';
import type { ThemeChoices } from '../../components/theme-choices.ts';
import { colourFieldOptions } from '../../lib/colour-role-swatches.ts';
import { t } from '../../i18n.ts';
import { sourceTokenUsage, toolTokenUsage, type ToolSources } from '../../lib/theme-relevance.ts';

// Older tools can have a local mode which would otherwise win over every
// document switch. Promote that choice once, retaining the other axes. An
// unnamed group is valid, so never test the group id for truthiness.
export function sharedModeChoice(groups: DocumentThemeGroup[], value: unknown, selection?: Record<string, string>) {
  const modes = groups.filter(group => group.kind === 'mode');
  if (modes.length !== 1) return null;
  const group = modes[0]!;
  const options = new Map(group.options.map(option => [option.id.toLowerCase(), option.id]));
  if (!options.has('light') || !options.has('dark')) return null;
  if (value === undefined || value === 'system') return { selection };
  if (value !== 'light' && value !== 'dark') return null;
  return { selection: { ...selection, [group.id]: options.get(value)! } };
}

export const sharedModeInputs = new WeakMap<object, string>();

export interface ThemeSectionOpts {
  /** The mounted view, holding `#theme-section` and `#theme-section-body`. */
  root: ParentNode;
  controller: DocumentThemeController;
  /** Loads the control. A test hands in the module it already imported. */
  load?: () => Promise<{ mountThemeChoices: typeof import('../../components/theme-choices.ts').mountThemeChoices }>;
  /** The input whose row the choices follow (manifest `render.themeChoicesAfter`). */
  after?: string;
  /** Something else the section holds that shows it with no theme group offered: the partner kit's line (plans/82 M8). */
  extraVisible?: () => boolean;
}

export interface ThemeSection {
  /** Show or hide the section again, after what `extraVisible` reads has changed. */
  refresh?(): void;
  destroy(): void;
}

/**
 * Open on first show when there is a colourway to pick: choosing the lead is the
 * reason the section exists. A design system that offers only light and dark
 * opens folded, so every tool's sidebar does not grow by a row nobody asked for.
 */
export function opensByDefault(groups: readonly DocumentThemeGroup[]): boolean {
  return groups.some((group) => group.kind === 'colourway');
}

export function mountThemeSection(opts: ThemeSectionOpts): ThemeSection {
  const { controller, root } = opts;
  const section = root.querySelector<HTMLDetailsElement>('#theme-section');
  const body = root.querySelector<HTMLElement>('#theme-section-body');
  const inputs = opts.after ? root.querySelector<HTMLElement>('#tool-inputs') : null;
  const anchor = opts.after ? `[data-input-id="${opts.after.replace(/["\\]/g, '\\$&')}"]` : '';
  // The hosted control's own node, which survives each inputs render.
  const hostedNode = inputs && body ? body.ownerDocument.createElement('div') : null;
  if (hostedNode) hostedNode.className = 'theme-choices-hosted';
  let control: ThemeChoices | null = null;
  let compareBtn: HTMLButtonElement | null = null;
  let loading: Promise<void> | null = null;
  let destroyed = false;
  let shownOnce = false;
  let wanted = false; // what the control last asked for
  const load = opts.load ?? (() => import('../../components/theme-choices.ts'));
  const inSlot = (): boolean => !!hostedNode?.parentElement && hostedNode.parentElement !== body;

  const syncCompareButton = (): void => {
    if (destroyed || !body) return;
    const canCompare = !!control && controller.groups().some((g) => g.options.length > 1);
    if (!canCompare) {
      compareBtn?.remove();
      compareBtn = null;
      return;
    }
    const targetParent = hostedNode ?? body;
    if (!compareBtn) {
      compareBtn = body.ownerDocument.createElement('button');
      compareBtn.type = 'button';
      compareBtn.className = 'btn btn--ghost btn--sm';
      compareBtn.dataset.themeCompareOpen = '';
      compareBtn.textContent = t('Compare looks');
      compareBtn.addEventListener('click', () => {
        void import('../../components/theme-compare-sheet.ts').then((m) => {
          m.openThemeCompareSheet(controller, {
            trigger: compareBtn,
            doc: body.ownerDocument,
          });
        });
      });
    }
    if (compareBtn.parentElement !== targetParent) {
      targetParent.append(compareBtn);
    }
  };

  const show = (next: boolean): void => {
    wanted = next;
    if (!section) return;
    syncCompareButton();
    if (hostedNode) hostedNode.hidden = inSlot() && !next;
    const extra = opts.extraVisible?.() === true;
    if (inSlot()) { section.hidden = !extra; return; }
    section.hidden = !next && !extra;
    if (next && !shownOnce) {
      shownOnce = true;
      if (opensByDefault(controller.groups())) section.open = true;
    }
  };

  // Right after the named input's row, or back to the separate section without one.
  const place = (): void => {
    if (!hostedNode || !body || destroyed) return;
    const row = inputs?.querySelector(anchor)?.closest('.input-row');
    if (row) { if (row.nextElementSibling !== hostedNode) row.after(hostedNode); }
    else if (hostedNode.parentElement !== body) body.append(hostedNode);
    if (control) show(wanted);
  };
  const watcher = inputs && typeof MutationObserver !== 'undefined' ? new MutationObserver(place) : null;
  watcher?.observe(inputs!, { childList: true });

  // The control (and its stylesheet) loads the first time there is something to
  // show, so a tool whose design system offers no choice never pays for the chunk. The
  // controller is subscribed throughout, so a design-system switch that brings
  // choices in shows the section without a remount.
  const sync = (): void => {
    if (destroyed || !section || !body) return;
    const visible = controller.groups().length > 0;
    if (control || !visible) { if (!control) show(false); return; }
    if (loading) return;
    loading = load().then(({ mountThemeChoices }) => {
      if (destroyed) return;
      control = mountThemeChoices(hostedNode ?? body, controller, { onVisible: show });
      place();
      show(wanted);
    }).catch((error: unknown) => {
      console.warn('[theme] the Design system section could not load:', error);
      loading = null;
    });
  };
  const off = controller.subscribe(sync);
  void controller.ready.then(sync);

  return {
    refresh() { if (!destroyed) show(wanted); },
    destroy() {
      destroyed = true;
      off();
      watcher?.disconnect();
      control?.destroy();
      control = null;
      compareBtn?.remove();
      compareBtn = null;
      hostedNode?.remove();
    },
  };
}

/** The runtime surface the usage tracker reads. */
export interface UsageRuntime {
  getModel(): ReadonlyArray<{ value?: unknown }>;
  subscribe(listener: () => void): () => void;
}

/**
 * Keep the controller's idea of what the tool reads current (plans/319 decision 9).
 * The tool's sources are read once, at mount. The inputs' values are read again
 * once the person's edits settle, because linking a colour to the design system,
 * or unlinking one, changes whether light and dark draw this tool differently.
 * A tool whose sources already read everything has nothing an edit can change, so
 * nothing is tracked. Returns the way to stop.
 */
export function trackToolTokenUsage(controller: Pick<DocumentThemeController, 'setUsage'>, tool: ToolSources, runtime: UsageRuntime, opts: { delayMs?: number } = {}): () => void {
  const fromSources = sourceTokenUsage(tool);
  if (fromSources.all || fromSources.any) return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  const off = runtime.subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; controller.setUsage(toolTokenUsage(tool, runtime.getModel())); }, opts.delayMs ?? 250);
  });
  return () => { if (timer) clearTimeout(timer); timer = null; off(); };
}

/**
 * Re-seed the colour field's swatches from a host scoped to the document's choice,
 * and redraw any swatch grid already open under `scope`. The swatches were read when
 * the tool mounted; without this, a colourway switch left the picker offering the
 * previous lead as "Primary".
 */
export async function refreshThemeSwatches(host: HostV1, scope: HTMLElement | null, colorField: {
  setSwatches(list: ColorSwatchOption[]): void;
  refreshSwatches(scope: HTMLElement): void;
}): Promise<void> {
  const swatches = await host.tokens?.colors?.();
  if (!swatches?.length) return;
  colorField.setSwatches(await colourFieldOptions(host, swatches, { wide: true }));
  if (scope) colorField.refreshSwatches(scope);
}

export interface InitialAppearance {
  input: string;
  value: string;
  colourway: string;
  mode: string;
}

/** Apply a tool's starting look once, only while a new piece still follows
 * the default mode. Choosing any swatch makes the mode explicit. */
export function suggestAppearance(
  controller: DocumentThemeController,
  runtime: {
    readonly tokenSelection?: Record<string, string>;
    getModel(): ReadonlyArray<{ id: string; value?: unknown }>;
    subscribe(listener: () => void): () => void;
  },
  hint: InitialAppearance,
): () => void {
  let stopped = false;
  let off: (() => void) | undefined;
  const stop = () => { stopped = true; off?.(); off = undefined; };
  const check = () => {
    if (stopped || runtime.getModel().find(i => i.id === hint.input)?.value !== hint.value) return;
    stop();
    const groups = controller.groups();
    const modes = groups.filter(g => g.kind === 'mode');
    const palettes = groups.filter(g => g.kind === 'colourway');
    const mode = modes[0];
    if (!mode || modes.length !== 1 || palettes.length !== 1 || palettes[0]?.active !== hint.colourway
      || runtime.tokenSelection?.[mode.id] !== undefined || mode.active === hint.mode
      || !mode.options.some(o => o.id === hint.mode)) return;
    void controller.choose(mode.id, hint.mode).catch(() => { /* keep the design system's look */ });
  };
  void controller.ready.then(() => {
    if (stopped) return;
    check();
    if (!stopped) off = runtime.subscribe(check);
  }).catch(stop);
  return stop;
}
