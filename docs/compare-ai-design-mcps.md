# AI Design MCPs Compared

Lolly Tools offers an MPL-2.0, zero-telemetry design engine with a zero-install remote MCP endpoint (`https://lolly.tools/api/mcp`), local stdio mode, W3C DTCG design tokens, and C2PA Content Credentials. Commercial MCP servers such as `@imgly/codesign-mcp` pair an MIT wrapper with a proprietary engine that imports PSD and IDML files natively. Choose based on licensing, hosting, and file-format needs.

_Last checked: 24 December 2026._

## Which design MCP server fits your workflow

| Criterion | Lolly Tools (`lolly.tools/api/mcp` & local MCP) | `@imgly/codesign-mcp` (IMG.LY CoDesign) |
| --- | --- | --- |
| Engine licence | MPL-2.0 open source for both engine and Lolly Work server | MIT-licensed MCP wrapper; proprietary CE.SDK CreativeEngine |
| Production licensing | No per-seat or render licence fee for standalone or self-hosted Lolly Work | Free locally via `npx`; commercial production scaling uses IMG.LY platform licensing |
| Zero-install remote HTTP | Yes: `https://lolly.tools/api/mcp` (browser-free tier, no token, rate-limited) | No public zero-install HTTP endpoint documented; runs locally over `stdio` via `npx` |
| Local stdio mode | Yes: `pnpm run mcp` or desktop/CLI local checkout, optional browser tier | Yes: `npx -y @imgly/codesign-mcp@latest stdio` (Node.js 22.15 or later) |
| Open-document co-editing | `/live/mcp` relay with 9 scoped document tools and 10-minute join window | Built-in browser visual editor for inspecting and adjusting generated scenes |
| Design-system governance | W3C DTCG tokens (`{color.semantic.text}`), house rules, and `lolly_check` | Brand presets and editable layout scenes |
| Provenance & verification | C2PA Content Credentials and `lolly_verify` by default on app and `lolly_render` exports | Standard media export files without built-in C2PA verification tooling |
| Self-hosted org & partner MCP | Lolly Work `/api/v1/mcp` with scoped `lwt_...` service and partner tokens | Local engine embedded in customer infrastructure under commercial terms |
| Native Adobe / InDesign imports | Focuses on SVG, PPTX, PDF, Penpot, and Lolly templates rather than PSD/IDML | Strong native import for PSD/PSB and IDML (InDesign), plus PPTX, PDF, and SVG |
| Telemetry posture | Zero telemetry from Lolly apps; optional operator-owned Lolly Work analytics | Local npm execution with no account required to start |

## What commercial design MCPs do better

`@imgly/codesign-mcp` is a strong choice when your team already works heavily in Adobe Photoshop or InDesign archives and wants direct PSD, PSB, or IDML import inside an agent loop with a single `npx` command. Teams that prefer a commercial vendor contract for embedded SDK support may also prefer IMG.LY's platform licensing model.

## Strengths of Lolly Tools

Lolly Tools fits teams that want to avoid hand-coding SVG, chart, diagram, QR code, print PDF, or PPTX layout coordinates inside LLM output tokens while keeping full source access under MPL-2.0. Its template-driven model turns a validated URL or MCP tool call into an editable link, a repeatable file, and optional C2PA Content Credentials.

Read [MCP Server](/info/build/mcp.html) for endpoint setup and limits, [Token workflows](/info/token-workflows.html) for W3C DTCG design-token governance, and [Lolly compared, tool by tool](/info/create/compare.html) for product-level comparisons with Canva, Figma, Adobe, and Penpot.

## Questions

### Is Lolly Tools free for commercial and automated MCP use?

Yes. Both the Lolly engine and the self-hosted Lolly Work server are licensed under MPL-2.0 with no per-seat or render licence fee. The public remote endpoint at `https://lolly.tools/api/mcp` is open with no account, subject to per-address rate limits and a shared daily budget.

### Can an agent edit an existing design without handing over broad access?

Yes. Lolly exposes `/live/mcp` with nine document-scoped tools (`lolly_live_connect`, `lolly_live_apply`, `lolly_live_undo`, and others) bound to one open document. An unused invitation expires after ten minutes, and every edit can be undone.

### When should a team pick `@imgly/codesign-mcp` instead of Lolly?

Pick `@imgly/codesign-mcp` when native PSD, PSB, or IDML (InDesign) import is a core requirement, or when your organisation specifically wants a commercial SDK agreement around CE.SDK CreativeEngine.

### How does Lolly prevent LLM output-token waste on graphics?

Instead of emitting raw SVG paths, chart coordinates, or slide XML inside model output tokens, an agent calls a typed Lolly tool (`lolly_render`, `lolly_compose`, or `lolly_build_url`) with compact semantic inputs. The engine produces deterministic output files outside the context window.

### Do Lolly MCP exports carry Content Credentials?

Exports from the desktop/web app and from `lolly_render` carry C2PA Content Credentials by default, verifiable with `lolly_verify` or Lolly Verify. The unauthenticated `GET /tool/{id}.{ext}` hot-link route omits Content Credentials so identical URLs return cacheable, byte-stable files.
