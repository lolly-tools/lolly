# Lolly compared, tool by tool

Choose the tool that handles your next change. If you need to find a layout, start with a template library. If the layout is already approved and 40 offices need their own version, try [Lolly Batch](/info/batch.html). You can keep the original in the design app your team knows.

_Last checked: 31 December 2026._

<!--i:eti-grid-->
## Compare by product

| Your job | What to compare |
|---|---|
| Find a starting point or make a campaign in many sizes | [Canva and Lolly](/info/compare-canva.html) for templates, brand controls and batches |
| Reuse a designer's source files | [Adobe apps and Lolly](/info/compare-adobe.html) for editable layers, type and print checks |
| Make approved assets from a product design | [Figma, Figma Buzz and Lolly](/info/compare-figma.html) for imports and spreadsheet workflows |
| Send a board to a print shop | [Penpot and Lolly Export](/info/compare-penpot.html) for physical size, black ink, bleed and PDF/X |
| Keep an approved library and control who can publish | [Brand portals and DAMs](/info/compare-brand-portals.html) for access, review and delivery |
| Generate files from an application | [Bannerbear, Placid and Lolly](/info/compare-render-apis.html) for API calls, migration and operating costs |
| Change a file format without uploading the original | [Online file converters](/info/compare-converters.html) for privacy and fidelity |
| Let an agent edit a design | [Design MCP servers](/info/create/compare-ai-design-mcps.html) for file support, access and token counts |

## Try the same job twice

Give both tools the same artwork, fonts and brief. Make a normal version, one with the longest headline you expect and one with a different photo crop. Then ask a colleague to correct one date using the saved work.

Record **setup time** separately from **time per approved file**. Count fixes, rejected files, paid services and any uploads. Inspect the actual delivery format. A perfect preview can still hide a missing font or a low-resolution picture.

[How Lolly compares](/info/positioning.html) explains our scoring and links to the evidence. These comparisons are written by the Lolly team. Product pages distinguish vendor documentation from checks you can repeat.

<!--i:eti-map-pin-->
## What runs where

Every comparison covers two parts of one open-source project. **Lolly** is the engine, apps and tools. **Lolly Work** is the organisation server, maintained in the [lolly-work repository](https://github.com/lolly-tools/lolly-work). Both are MPL-2.0, and an organisation decides which Lolly Work services to turn on.

::: cols
## On your device: Lolly

- No account for standalone use
- Making, editing, converting and exporting
- Works offline once the tools and assets it needs are saved
- On-device Content Credentials for supported exports
- [Private collabs](/info/collaborate.html) between two devices

## On your organisation's server: Lolly Work

- Single sign-on, SCIM provisioning, roles and policies
- Shared catalogues, team projects and work collabs
- Approvals, usage reporting and audit records
- Server rendering, recoverable jobs and approved delivery
- Server signing with the organisation's identity
:::

Local tools can work with files on the device. A remote model, URL import, shared project or server render involves another system. Check which service receives the inputs before using confidential material.

<!--i:eti-info-->
## What every comparison assumes

Check these limits before choosing a deployment.

- **Lolly Work collabs run on a single server node today.** Their scale and operating history differ from the long-established hosted products. [Lolly Work status and roadmap](/info/work-status.html) records the current limits.
- **The [public demo](/info/start/what-lolly-work-does-today.html#try-the-demo) is temporary.** A durable organisation deployment needs persistent storage and an operator. [Install Lolly Work](/info/work-install.html) covers both.
- **There is no per-seat software licence charge** for Lolly or a self-hosted Lolly Work. Hosting, storage and operations still cost money.
- **A signature is not a trusted signer.** A verifier shows the signer as trusted only when the verifier trusts the certificate that signed the file. [Content Credentials Identity](/info/content-credentials-identity.html) explains how.
