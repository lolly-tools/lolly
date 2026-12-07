# Content Matrix and Campaign Factory

<a id="content-factory"></a>

When a content team scales a launch across five social placements, four languages and three campaign stories, an ordinary spreadsheet balloons to sixty manual rows and sixty separate files to inspect by hand. **Lolly's Content Factory** turns that repetition into one structured **Content Matrix**: you keep one clean table of stories, declare the channels, languages and colourways once, review only the cells that raise a warning, and schedule or export finished **Release Packets** with captions, alt text, UTM links and Content Credentials attached.

![Four axes feed one Content Matrix: story rows from a brief or live table, channels and sizes, locales and markets, and campaign colourways, expanding every valid cell without duplicate spreadsheet rows](/info/diagrams/concepts/content-matrix-axes.svg)

Everything in this guide runs on your own device in **[Lolly Batch](/#/batch)** (`#/batch`) and in the `lolly` CLI. When your team connects **[Lolly Work](/info/organisation.html)**, the same matrix gains shared slice approvals, live `.ics` calendar feeds, and governed publishing to social channels, DAM libraries, S3, Git pull requests and webhooks.

<!--i:eti-table-->
## Try a working matrix in 60 seconds

You do not need a CSV or a finished template to try a full campaign run.

1. Open **[Lolly Batch](/#/batch)** (`#/batch`), or open any exportable tool, press **Export**, and choose **Make many versions** to carry your live design straight into Row 1.
2. Switch the top view toggle from **Sheet** to **Matrix** or **Calendar**.
3. Press **Load sample campaign**. Lolly populates a multi-channel starter campaign with stories, locales, scheduled dates, captions, hashtags and UTM links so your team can click through every room before connecting real copy.

![The four rooms of Lolly Batch in order: Sheet loads or connects your rows, Matrix pivots thumbnails across two axes, Exceptions isolates warnings after auto-fit, and Calendar checks rights before scheduling or posting](/info/diagrams/concepts/content-factory-loop.svg)

::: cols
### 1. Sheet

- Your structured table of stories and per-row overrides.
- Paste from Excel, import `.csv` or `.xlsx`, or connect a live **Google Sheet** or **Airtable** view.
- Edit any cell in place without forking the underlying template.

### 2. Matrix

- A two-dimensional thumbnail pivot across any two axes, such as **Story by Channel** or **Channel by Locale**.
- Spot missing placements or visual imbalance across an entire launch on one screen.
- Click any cell to inspect or detach an override for that single version.
:::

::: cols
### 3. Exceptions

- Runs automated layout, contrast and rights preflight across the whole matrix.
- Applies bounded auto-fit first (for example, stepping to a `shortHeadline` field or permitted type scale when a German translation runs long) and records the repair on the cell receipt.
- Lists **only** the remaining warnings or errors so reviewers inspect four cells instead of two hundred.

### 4. Calendar

- Groups scheduled pieces by **Agenda**, **Week**, **Month** or **Channels** swimlanes.
- Checks asset licence expiry dates and seasonal colourway windows against each scheduled `publishAt` date.
- Opens the **Social Post Composer** on any slot to refine captions, hashtags, UTMs and alt text, export `.ics` schedules, or schedule and post through Lolly Work.
:::

<!--i:eti-layers-->
## Build your team's first Content Matrix

A first-time content team can roll out a reliable matrix in five small steps. Start with three stories and two channels on day one; add locales, multi-tool recipes and live sheet bindings once the first run ships.

### Step 1: Start from one on-brand template

Pick who sets the visual rules and what changes from piece to piece:

- **From any Lolly tool:** Open a tool such as Quote Card, Link Card, Announcement or Audiogram. Dial in your brand look (use **Compare** in the Design System panel to preview every colourway and light or dark mode side by side), open **Export**, and press **Make many versions**. Lolly opens `#/batch` with your exact settings in Row 1.
- **From a custom Lolly Design master:** Lay out your master in **[Lolly Design](/info/design.html)** and give editable layers clear field names (`headline`, `shortHeadline`, `speaker`, `role`, `date`). Define named **size sets** (such as `social-square`, `social-portrait`, `story` and `social-landscape`) in **[Lolly Design System Setup](/info/brand-studio.html)** so one master stages every aspect ratio cleanly.

### Step 2: Structure one clean story table

Instead of duplicating a row for every size, keep **one row per story or scheduled drop** and let columns (or a Campaign Plan) carry the axes. Copy this starter table into Google Sheets, Airtable or Excel to try your own copy:

| `story` | `headline` | `shortHeadline` | `channel` | `locale` | `colourway` | `publishAt` | `postCopy` | `ctaUrl` |
|---|---|---|---|---|---|---|---|---|
| `keynote` | `Announcing Lolly 1.2.5 for Content Teams` | `Lolly 1.2.5 Launch` | `linkedin` | `en` | `spearmint` | `2026-12-10T09:00:00Z` | `One table, every channel and language.` | `https://lolly.tools/launch` |
| `keynote` | `Lolly 1.2.5 fuer Content-Teams ist da` | `Lolly 1.2.5 Start` | `linkedin` | `de` | `spearmint` | `2026-12-10T09:00:00Z` | `Eine Tabelle fuer alle Kanaele.` | `https://lolly.tools/de/launch` |
| `workshop` | `Live Workshop: Build Your First Matrix` | `Live Matrix Workshop` | `bluesky` | `en` | `persimmon` | `2026-12-12T15:00:00Z` | `Join our 30-minute walkthrough.` | `https://lolly.tools/workshop` |

To bring your table into `#/batch`:

- **Paste or import a file:** Drag a `.csv` or `.xlsx` onto the Batch grid, or paste cells straight from your spreadsheet.
- **Connect a live source:** Press **Source** in the Batch toolbar to bind a **Google Sheet** or **Airtable** base, table and view. Lolly records a snapshot digest of the table: when a writer updates three headlines tomorrow, Lolly highlights the changed rows (`v1` to `v2`) so you re-render and re-approve only what moved. Optional writeback columns write render status and delivery links back to your sheet.

### Step 3: Combine several tools with a Campaign Plan (BOM)

Most real campaigns need more than one flat template. A launch row might need a **QR Code** tagged with a channel UTM parameter, a **Work Avatar** speaker badge, responsive **Design** social cards that embed both, an **Audiogram** MP4 video, and a **Print Sheet** PDF for the venue.

In Lolly, a **Campaign Bill of Materials (BOM)** (`CampaignBomV1`) links those steps into one bounded, deterministic recipe (`depth <= 4`, up to 24 steps):

![One campaign row renders shared upstream ingredients such as a UTM-tagged QR code and speaker ring first, passes them into social, deck, motion and email deliverables, and pairs each signed file with a packet.json Release Packet](/info/diagrams/concepts/campaign-bom-flow.svg)

Save a recipe as a `.json` file and load it with **Campaign plan (BOM)** in `#/batch` (or run `lolly bom preview campaign.bom.json` in the terminal):

```json
{
  "schema": "lolly/campaign-bom-v1",
  "id": "winter-launch",
  "name": "Winter Launch Kit",
  "matrix": {
    "channels": ["linkedin", "instagram-story"],
    "locales": ["en", "de"],
    "colourways": ["spearmint"]
  },
  "steps": [
    {
      "id": "utm_qr",
      "kind": "ingredient",
      "tool": "qr-code",
      "format": "svg",
      "inputs": {
        "url": "{{ctaUrl}}?utm_source={{channel}}&utm_lang={{locale}}"
      }
    },
    {
      "id": "social_card",
      "kind": "deliverable",
      "tool": "quote-card",
      "format": "png",
      "inputs": {
        "quote": "{{headline}}",
        "author": "{{speaker}}",
        "badge": { "$step": "utm_qr" }
      }
    }
  ]
}
```

::: note Override one cell without breaking the matrix
If the German vertical story needs a tighter crop or custom wording, click that cell in **Matrix** and edit its field. Lolly stores a **detached cell patch** on `(row, step, channel, locale)` only. If the event date or speaker title changes upstream later, every non-detached field still updates across all cells automatically.
:::

### Step 4: Review only the Exceptions

Switch to **Exceptions** before rendering or requesting sign-off:

1. **Automatic bounded fit repair runs first.** When a translated headline overflows its box, Lolly checks the template's declared repair rules (falling back to `shortHeadline`, stepping type size within the template's minimum readable floor, or switching to a declared compact layout). Every automatic adjustment is written onto the cell receipt so reviewers see *"Auto-fitted"* rather than a silent change.
2. **Only unresolved warnings demand human eyes.** Cells with remaining text clipping, low APCA contrast, missing glyphs or expired asset rights appear grouped by issue type.
3. **Comment or wake an agent directly on a cell.** Click the comment pin on any cell in **Matrix** or **Exceptions** to start an anchored thread for a teammate, or mention `@agent` so an invited account or project agent trims the copy and replies in the thread.

### Step 5: Schedule on the Calendar and ship Release Packets

Raw `.png` and `.mp4` files in a shared drive force social and ops teams to copy-paste captions, alt text, links and approvals across five tabs. Lolly eliminates that handoff friction in two ways:

- **Visual Content Calendar (`#/batch` -> Calendar):**
  - Switch between **Agenda**, **Week**, **Month** and **Channels** views. Drag any unscheduled card onto a day to set `publishAt`.
  - **Rights and window preflight:** Lolly compares each slot's `publishAt` and `expiresAt` against the licence dates of every photo, font and partner mark inside that piece ([Creative rights and credits](/info/creative-rights.html)), plus any seasonal campaign colourway window. An asset whose licence ends before `publishAt` flags the slot before publishing.
  - **Social Post Composer:** Click any scheduled card to edit channel-aware `postCopy` with live character limits, hashtags, UTM parameters and automatically synthesised `altText` read from the template's text layers and asset descriptions. Press **Copy social pack** for personal posting, export an `.ics` calendar file, or connect **Lolly Work** to request **Slice approvals** (for example, a regional lead approving the entire `de` slice at once) and press **Schedule in Work** or **Post now**.
- **Atomic Release Packets (`packet.json`):**
  - Every factory export pairs your C2PA-signed media bytes with a machine-readable `packet.json` sidecar containing dimensions, SHA-256 digests, C2PA claim summary, `title`, `postCopy`, `altText`, `utmUrl`, `hashtags`, `locale`, `publishAt`, `designSystemRevision` and `approvalId`. Downstream destinations (Bluesky, Mastodon, LinkedIn Organization, Buffer, Optimizely CMP, S3, WebDAV, Signed HTTPS webhooks, n8n workflows and Git pull requests) receive the artwork and its verified publish metadata together.

<!--i:eti-clipboard-->
## First-week rollout checklist for a content team

| Day | Milestone | Where in Lolly |
|---|---|---|
| **Day 1** | Set up your logo, colours, type and social `sizeSets` once | **[Design System Setup](/#/start)** (`#/start`) |
| **Day 2** | Open one high-volume tool, press **Make many versions**, and explore **Load sample campaign** | **[Lolly Batch](/#/batch)** (`#/batch`) |
| **Day 3** | Connect your team's Google Sheet, Airtable view or `.xlsx` brief and pivot **Matrix** by channel and locale | **Batch -> Source & Matrix** |
| **Day 4** | Triage **Exceptions** together and pin cell comments on any overflow or contrast warning | **Batch -> Exceptions** |
| **Day 5** | Drag approved pieces onto **Calendar**, subscribe your team's calendar app via `.ics`, or connect **Lolly Work** for slice sign-off and scheduled delivery | **Batch -> Calendar** & **[Lolly Work Delivery](/info/work-delivery.html)** |

<!--i:eti-map-pin-->
## Where to go next

- **[Lolly Batch and Lolly Multi-edit](/info/batch.html)**: keyboard shortcuts, cell selection, per-row `_themes` CSV syntax and side-by-side multi-session editing.
- **[Colourways](/info/colourways.html)** and **[One brand, several kinds of communication](/info/kinds-of-communication.html)**: how campaign colourway windows and communication rules keep high-volume series on brand.
- **[CLI batch and automation](/info/cli-automation.html)**: run `lolly batch`, `lolly matrix` and `lolly bom` headlessly in CI, GitHub Actions or n8n with incremental `--changed-only` caching.
- **[AI Agents](/info/ai-agents.html)**: connect Claude, Codex, Cursor or Antigravity over MCP (`lolly_bom`, `lolly_preview_matrix`) or mention `@agent` on an exception cell.
- **[Governed delivery in Lolly Work](/info/work-delivery.html)**: configure scheduled social, DAM, storage, CMP and Git pull request destinations with byte-verified receipts.
