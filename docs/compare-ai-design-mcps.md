# AI Design MCPs Compared

Choose IMG.LY CoDesign to import PSD or IDML directly through MCP. For a manual import, [Lolly Design](/info/design-import.html) also opens both formats. Choose Lolly Tools if you want a public MCP endpoint for supported tools, a local renderer you can modify, or shared templates with partner access managed by Lolly Work. Both can take layout work out of the model.

## Which design MCP server fits your workflow?

| Decision | Lolly Tools | IMG.LY CoDesign 0.9.0 |
| --- | --- | --- |
| First connection | Add `https://lolly.tools/api/mcp` without an account. The public endpoint has rate limits and a shared daily budget. | Run `npx -y @imgly/codesign-mcp@0.9.0 stdio` locally with Node.js 22.15 or later. |
| Existing artwork | Start from a Lolly template, SVG, PPTX or Penpot file. | Import PSD, PSB, IDML, PPTX, PDF, SVG and other formats. |
| Human review | Invite an agent into one open document. An unused invitation expires after ten minutes. | Open the design in a browser editor with `view`. The agent can continue from your saved changes. |
| Print and motion | Use a local installation with the browser tier for CMYK print PDF and video. The public endpoint covers a smaller set of formats. | The README lists PDF/X, MP4 with audio and WAV/M4A export. Video and audio need the native engine. |
| Brand control | Use W3C DTCG design tokens and check a document against house rules with `lolly_check`. | Use embedded design skills and a checklist of required files and copy. |
| Hosting and licence | Lolly Tools and Lolly Work use MPL-2.0. Hosting and operating your own server still cost money. | Preview terms allow free local work and restrict redistribution and hosting. The README calls for a separate production licence. |
| Data leaving the machine | A local render can stay on your machine. A remote call sends the inputs you provide to that server. | CoDesign offers controls for usage and error reports. IMG.LY documents a separate CE.SDK licence check and usage report at startup. |

## What commercial design MCPs do better

If a customer sends a layered Photoshop document or an InDesign interchange file, opening it directly in CoDesign can save a template rebuild. Try one representative file first. Check fonts, editable layers and the exported PDF against the original.

## Strengths of Lolly Tools

Lolly can reuse a layout with approved inputs across languages and sizes. For a training video, keep the imagery and soundbed fixed, supply the translated text and narration, then check line breaks, timing and audio in every version. A repeat render can run without a model call. Translation, recording and review still take work.

Use the [production calculator](/info/#savings) to compare your own assumptions. Count the initial setup, retries and rejected files on both sides. A competing workflow that already batches without a model call can have the same marginal token cost.

## How many tokens does a design take?

For 50 campaign cards, the sample SVG markup takes 26,296 tokens. A single Lolly call plus the 50 CSV rows takes 1,655. The difference depends on what the agent already knows. Loading a large tool catalogue for one small job can cost more than writing the markup.

| Sample output | Raw markup | Lolly input |
| --- | ---: | ---: |
| 12 slides | 20,126 tokens of slide and theme XML | 715 tokens for a composition using an existing master |
| 50 campaign cards | 26,296 tokens of SVG | 1,655 tokens for a card call and CSV |
| One four-series chart | 2,496 tokens of SVG | 137 tokens for a chart call |

**Count setup separately.** With the same encoding, the JSON for three discovery and rendering tools takes 4,937 tokens. The full 30-tool response takes 54,601. Clients can filter, defer or cache schemas. Check what your client actually sends.

These are text counts for [fixed samples](https://github.com/lolly-tools/lolly/tree/42eed5ec0fc1c02be94713da76ecabfe9d04cc52/benchmarks/fixtures) using `o200k_base` with `gpt-tokenizer` 4.1.2. The totals exclude instructions, skills, retries and review. No model generated or graded the files in this test. A script that already reuses a layout can avoid repeated markup too.

[Download the measured counts and reproduction command](/info/mcp-tokens.json). Run the command at the linked source revision and compare `tasks` and `mcpToolsList`. The default repository report uses a faster approximation.

For a [production quality comparison](/info/create/collaborating-with-agents.html#how-many-tokens-does-a-finished-file-take), count every attempt and divide by the number of files that pass the same delivery checks.

::: details Test a handoff between two agents
Have one agent make a card from approved copy. Save the editable document and the first export. In a fresh conversation, give another agent access to the saved document and ask for one date change without sharing the first conversation.

Compare the text and layout outside the edited area, then ask a colleague to change the date by hand. Record the time, calls, retries and data sent to each service. Include the time spent restoring any unintended changes. For sensitive material, start with invented names and figures.
:::

## Questions

### Is Lolly Tools free for commercial and automated MCP use?

Yes. The MPL-2.0 licence has no per-seat or per-render fee. For local use run `pnpm run mcp` from a checkout. Install the browser tier with `pnpm run mcp:install-browser` for formats that need a browser. See [MCP Server](/info/build/mcp.html) for endpoint limits and setup.

### Can an agent edit one document without access to the rest of the workspace?

Yes. An invitation to `/live/mcp` scopes nine tools to one open document. You can undo an agent edit. For recurring partner production, [Lolly Work](/info/manage/partner-portals-mcp.html) supports scoped service credentials at `/api/v1/mcp`.

### Do Lolly MCP exports carry Content Credentials?

It depends on the renderer and settings. A browser-free `lolly_render` call with no signing options produces no credential. Browser-tier tools generally add one unless they opt out. [Check the signing options](/info/build/mcp.html#content-credentials-and-the-c2pa-argument) and use `lolly_verify` on the delivered file.

## Sources

Checked 25 December 2026 against the [CoDesign 0.9.0 README](https://cdn.jsdelivr.net/npm/@imgly/codesign-mcp@0.9.0/README.md) and [preview licence](https://cdn.jsdelivr.net/npm/@imgly/codesign-mcp@0.9.0/LICENSE.md). Confirm production terms with IMG.LY before deploying. The feature comparison uses published documentation. The sample counts do not compare the two products’ output quality, billed usage or network traffic.
