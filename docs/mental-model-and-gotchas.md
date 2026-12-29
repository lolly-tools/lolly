# Mental Model and Common Gotchas

Lolly keeps tools, design systems, and user uploads in separate layers so one template renders identically across browser, desktop, CLI, and MCP. Most first-day surprises come from mixing up `.lolly` archives with design systems, colliding CLI flag names, assuming `SKILL.md` replaces live token resolution, or expecting Lolly Work's telemetry dashboard to fill automatically.

## Quick reference: five common surprises

| Area | What people often expect | How Lolly actually works | What to do |
| --- | --- | --- | --- |
| `.lolly` archive vs. design system | Opening any `.lolly` file replaces the active brand | A `.lolly` archive can hold a saved project, a reusable template, or a design-system pack (`tokens.json`, fonts, logos) | Read the open preview prompt; switch active brands under **Settings > Preferences > Design systems** |
| CLI flag scoping (`--input.<id>=`) | Every tool input always uses `--<id>=` safely | Reserved flags (`--output`, `--format`, `--width`, `--lang`) win over a bare input flag with the same name | Prefix colliding tool inputs with `--input.`, such as `--input.text=Hello` or `--input.format=square` |
| Device-wide Assets visibility | Uploading an image scopes that file to one design system | Uploads in **Assets** live on the device and appear across every design system | Use **Logos > Custom marks** in Lolly Design System Setup when a logo belongs to one design system |
| `SKILL.md` coverage boundaries | `SKILL.md` alone supplies every hex colour and font file | `SKILL.md` carries written brand rules and workflow guidance; font binaries and live token resolution live in the design system | Pair `SKILL.md` with `lolly://design-context` (MCP) or `lolly system status` / `lolly system inspect` (CLI) |
| Empty Lolly Work usage charts | Charts fill as soon as people use an app | Lolly 1.3.1 and older apps send no usage counts. Newer web, desktop and mobile apps send them while a member is signed in. The command line and terminal apps send none | Use the **Audit log** and **Connected apps** pages, or send your own events to `POST /api/v1/telemetry` |

## `.lolly` archives are not all design systems

The `.lolly` extension packages portable Lolly content, not one fixed object type. An exported design holds editable layers; a shared template (**Share with rules**) holds a locked layout plus allowed inputs; and a design-system file holds tokens, fonts, and logos. Importing a design-system file adds a separate design system alongside your existing ones rather than merging two brands together.

For partner workflows, see [Working with partners](/info/create/partners.html) and [Co-branded partner portals and agent tokens](/info/manage/partner-portals-mcp.html).

## `--input.<id>=` prevents CLI flag collisions

On the `lolly` CLI, every tool input is normally passed as `--<id>=<value>` to mirror URL mode parameters. When a tool declares an input whose `id` matches a reserved CLI or export flag, pass `--input.<id>=<value>` so the CLI routes that value to the tool instead of interpreting that value as an export setting.

```bash
lolly qr-code --input.text="Launch day" --export=svg --output=qr.svg
```

Run `lolly describe <tool-id>` to inspect exact input ids, defaults, and formats, or pass `--inputs=file.json` (`--inputs=-` for stdin) for structured payloads. See [lolly CLI](/info/build/cli.html) for the full command model.

## Device-wide Assets vs. design-system custom marks

Files dropped into **Assets** belong to the device store, not the active design system. Switching between Lolly Demo, Lolly Starter, and an imported brand keeps those uploads visible in pickers across all three. When a mark belongs strictly to one brand and should travel inside that brand's `.lolly` design-system file, add the SVG under **Logos > Custom marks** instead.

## `SKILL.md` vs. live design context

A brand's `SKILL.md` documents tone, layout rules, logo usage guidance, and allowed patterns for humans and agents. A skill file is not a font package and does not replace runtime W3C DTCG resolution: colour hex values, theme overrides, and pinned font weights come from the active design system (`lolly://design-context` and `lolly_inspect_tokens` over MCP, or `lolly system inspect` in the CLI).

## Why Lolly Work's telemetry dashboard starts empty

Lolly 1.3.1 and older apps send no usage counts to `/api/v1/telemetry`. Newer web, desktop and mobile apps send them while a member is signed in. The command line and terminal apps send none. The **Audit log** and **Connected apps** pages do not need these events. [Telemetry and dashboards](/info/operate/telemetry.html) has the event list and the consent rules.

```js
// Emit one allowlisted usage event from an operator-owned client
await fetch('https://work.example.com/api/v1/telemetry', {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${sessionToken}` },
  body: JSON.stringify({ events: [{ event: 'render.export', toolId: 'qr-code', format: 'svg' }] }),
});
```

## Questions

### Why does my Lolly Work telemetry dashboard show no usage charts?

Lolly 1.3.1 and older apps send no usage counts. Update the apps, or send allowlisted events such as `tool.open` or `render.export` from a client of your own. The Audit log and Connected apps pages fill without these events.

### When should I use `--input.text=` instead of `--text=` on the CLI?

Use `--input.<id>=` whenever a tool input name collides with a reserved CLI or export flag, or when you want explicit scoping inside scripts that mix export options with tool inputs.

### Why does an image I uploaded still appear after switching design systems?

Uploads placed in **Assets** are stored device-wide and remain offered across every design system. Add brand-specific marks under **Logos > Custom marks** so those marks stay scoped to one design system and travel inside its `.lolly` export.

### Does importing a `SKILL.md` file install brand fonts and live hex values?

No. `SKILL.md` holds written standards and guidance for people and agents. Live hex resolution, themes, and font files come from the active design system via `lolly://design-context`, `lolly_inspect_tokens`, or a `.lolly` design-system pack.

### Does opening a `.lolly` file overwrite my current design system?

No. A `.lolly` archive may hold a project, a reusable template, or a design-system pack. Opening a design-system pack adds a separate design system on the device, keeping existing design systems intact.
