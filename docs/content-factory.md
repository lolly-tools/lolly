# Content Matrix and Campaign Factory

<a id="content-factory"></a>

Use [Lolly Batch](/#/batch) to compare campaign versions across channels and languages, review rows that need attention, and set publish dates. A campaign plan can generate the combinations from one story table. Connect [Lolly Work](/info/organisation.html) when the team needs shared approvals or publishing.

![How stories, channels, locales and colourways combine into campaign deliverables](/info/diagrams/concepts/content-matrix-axes.svg)

<!--i:eti-table-->
## Try a working matrix in 60 seconds

Open an empty [Batch table](/#/batch), switch to **Matrix** or **Calendar**, and choose **Load sample campaign**. The sample has four rows with channels, languages and publish dates.

![From the Batch table to Matrix, Exceptions and Calendar](/info/diagrams/concepts/content-factory-loop.svg)

### 1. Sheet

Choose a template in **Table** to start a row, or use **Make many versions** in a tool's Export panel to bring a design into Batch. For spreadsheet imports, pasted cells and bulk edits, see [Make many versions of one design](/info/batch.html#make-many-versions-of-one-design).

### 2. Matrix

Choose **Rows** and **Columns** to group versions by tool, channel, locale, size or format. Try **Channel** by **Locale** to see which languages each channel covers. An empty intersection shows a missing combination. Use **+** there to add a version, select an existing version to edit its row in Table, or select two to eight cells and choose **Edit side by side** to compare and tune those variations together in [Multi-edit](/info/batch.html#edit-several-saved-designs-together).

### 3. Exceptions

Exceptions lists rows with export or schedule findings, and [writing suggestions](/info/brand-studio.html#writing) when the design system has a voice. Each row shows what needs attention and whether the finding is a warning or an error. Choose **Open in sheet** to edit the row, then return to Exceptions to check again. When the list is clear, the view shows how many rows passed.

### 4. Calendar

Choose a date beside an **Unscheduled deliverable**, or drag the row onto a day in **Week** or **Month**. Set **Agenda** for a date-ordered list or **Channels** to group rows by destination. Select a row to edit its post details. **Export .ics** downloads the schedule.

<!--i:eti-layers-->
## Build your team's first Content Matrix

A first-time content team can roll out a reliable matrix in five small steps. Start with three stories and two channels on day one; add locales, multi-tool recipes and live sheet bindings once the first run ships.

### Step 1: Start from one on-brand template

Pick who sets the visual rules and what changes from piece to piece:

- **From any Lolly tool:** Open a tool such as Quote Card, Link Card, Announcement or Audiogram. Dial in your brand look (use **Compare** in the Design System panel to preview every colourway and light or dark mode side by side), open **Export**, and press **Make many versions**. Lolly opens `#/batch` with your exact settings in Row 1.
- **From a custom Lolly Design master:** Lay out your master in **[Lolly Design](/info/design.html)** and give editable layers clear field names (`headline`, `shortHeadline`, `speaker`, `role`, `date`). Define named **size sets** (such as `social-square`, `social-portrait`, `story` and `social-landscape`) in **[Lolly Design System Setup](/info/brand-studio.html)** so one master stages every aspect ratio cleanly.

- **From a talk, podcast or interview:** Choose **More actions** then **Start from a recording** in `#/batch`. Lolly finds the passages worth sharing on your device and adds the ones you keep as Quote and Audiogram rows. See [Start from a recording](/info/batch.html#start-from-a-recording).

### Step 2: Structure one clean story table

Instead of duplicating a row for every size, keep **one row per story or scheduled drop** and let columns (or a Campaign Plan) carry the axes. Copy this starter table into Google Sheets, Airtable or Excel to try your own copy:

| `story` | `headline` | `shortHeadline` | `channel` | `locale` | `colourway` | `publishAt` | `postCopy` | `ctaUrl` |
|---|---|---|---|---|---|---|---|---|
| `keynote` | `Announcing Lolly 1.2.5 for Content Teams` | `Lolly 1.2.5 Launch` | `linkedin` | `en` | `spearmint` | `2026-12-10T09:00:00Z` | `One table, every channel and language.` | `https://lolly.tools/launch` |
| `keynote` | `Lolly 1.2.5 fuer Content-Teams ist da` | `Lolly 1.2.5 Start` | `linkedin` | `de` | `spearmint` | `2026-12-10T09:00:00Z` | `Eine Tabelle fuer alle Kanaele.` | `https://lolly.tools/de/launch` |
| `workshop` | `Live Workshop: Build Your First Matrix` | `Live Matrix Workshop` | `bluesky` | `en` | `persimmon` | `2026-12-12T15:00:00Z` | `Join our 30-minute walkthrough.` | `https://lolly.tools/workshop` |

To bring your table into `#/batch`:

- **Paste or import a file:** Drag a `.csv` or `.xlsx` onto the Batch grid, or paste cells straight from your spreadsheet.
- **Connect a live source:** Choose **More actions** then **Connect sheet** to bind a **Google Sheet** or **Airtable** base, table and view. Lolly records a snapshot digest of the table: when a writer updates three headlines tomorrow, Lolly highlights the changed rows (`v1` to `v2`) so you re-render and re-approve only what moved. Optional writeback columns write render status and delivery links back to your sheet.

### Step 3: Combine several tools with a Campaign Plan (BOM)

Most real campaigns need more than one flat template. A launch row might need a **QR Code** tagged with a channel UTM parameter, a **Work Avatar** speaker badge, responsive **Design** social cards that embed both, an **Audiogram** MP4 video, and a **Print Sheet** PDF for the venue.

In Lolly, a **Campaign Bill of Materials (BOM)** (`CampaignBomV1`) links those steps into one bounded, deterministic recipe (`depth <= 4`, up to 24 steps):

![One campaign row renders shared upstream ingredients such as a UTM-tagged QR code and speaker ring first, passes them into social, deck, motion and email deliverables, and pairs each signed file with a packet.json Release Packet](/info/diagrams/concepts/campaign-bom-flow.svg)

### Plan before rendering

**Keep the recipe while the campaign changes.** A bill of materials (BOM) describes inputs, steps and combinations. A render URL describes one request. Preparing a list of addresses does not fetch them. An approved file is a separate record. Keep its bytes and release packet when the exact edition matters.

[Try the festival planner](/info/#on-demand). Ten venues and twelve placements give 120 distinct QR destinations. If you request twelve, 108 remain unrequested. That count says nothing about tokens or server time. A link preview can fetch a file, a repeat request can hit a cache and a changed design can require a fresh render.

1. Download the campaign BOM and the corresponding Work URL paths. Both cover the whole plan. Inspect the JSON with `lolly bom preview form-tour.bom.json --json` or load it in **Campaign plan (BOM)** in [Batch](/#/batch).
2. Change the sample destinations and expand the plan again. For this single-step example, take each expanded cell's `values.url`, URL-encode it and set it as the `url` parameter of `/render/qr-code.svg` on your Work instance. Keep paths as text until needed. A raw render request does not run a whole BOM or follow later edits to a saved JSON file.
3. Request a proof with appropriate server export access. Check that the QR scans to the correct venue and placement. For linked ingredients or an approved release, run the recipe and follow your [campaign approval process](/info/manage/approvals.html#review-a-campaign-slice). Recheck affected variants when inputs change.
4. Keep secrets and personal data out of URLs. Use [Work jobs](/info/manage/render-jobs.html) for stored outputs. [Public hot links](/info/build/mcp.html#hot-link-render-urls) have different routes and limits.

A minimal campaign plan for one venue and two placements follows. The two cells share the same destination page and use different tracking parameters.

```json
{
  "schema": "lolly/campaign-bom-v1",
  "version": 1,
  "id": "form-tour",
  "name": "Form festival passes",
  "fields": [
    { "id": "destination", "type": "url", "label": "Venue page", "default": "https://example.org/form/1" }
  ],
  "matrix": {
    "axes": [
      { "id": "placement", "kind": "custom", "entries": [
        { "id": "poster", "channel": "poster" },
        { "id": "ticket", "channel": "ticket" }
      ] }
    ]
  },
  "steps": [
    {
      "id": "code",
      "name": "Festival QR",
      "role": "deliverable",
      "toolId": "qr-code",
      "format": "svg",
      "bindings": [
        { "input": "url", "from": { "$utm": { "field": "destination", "medium": "qr", "content": "form" } } }
      ]
    }
  ]
}
```

### Step 4: Review only the Exceptions

Open [Exceptions](#3-exceptions) before rendering. Use **Comment** on a flagged row to keep the discussion with that version. In Matrix, the comment button opens a thread for the selected combination.

### Step 5: Schedule on the Calendar and ship Release Packets

Use the [Calendar](#4-calendar) to set dates. Open a row to edit its caption, alt text, campaign link and embargo. **Copy social pack** prepares the post for manual publishing. With Lolly Work connected, use **Schedule in Work** or **Post now** for a configured destination.

For a file-based handoff, the CLI campaign renderer writes a `*.packet.json` file beside each deliverable. The packet identifies the rendered file by its SHA-256 digest and carries the campaign metadata for that version.

<!--i:eti-clipboard-->
## First-week rollout checklist for a content team

| Day | Milestone | Where in Lolly |
|---|---|---|
| **Day 1** | Set up your logo, colours, type and social `sizeSets` once | **[Design System Setup](/#/start)** (`#/start`) |
| **Day 2** | Open one high-volume tool, press **Make many versions**, and explore **Load sample campaign** | **[Lolly Batch](/#/batch)** (`#/batch`) |
| **Day 3** | Connect your team's Google Sheet, Airtable view or `.xlsx` brief and pivot **Matrix** by channel and locale | **Batch → More actions → Connect sheet** |
| **Day 4** | Triage **Exceptions** together and pin cell comments on any overflow or contrast warning | **Batch -> Exceptions** |
| **Day 5** | Drag approved pieces onto **Calendar**, subscribe your team's calendar app via `.ics`, or connect **Lolly Work** for slice sign-off and scheduled delivery | **Batch -> Calendar** & **[Lolly Work Delivery](/info/work-delivery.html)** |

<!--i:eti-map-pin-->
## Where to go next

- **[Lolly Batch and Lolly Multi-edit](/info/batch.html)**: keyboard shortcuts, cell selection, per-row `_themes` CSV syntax and side-by-side multi-session editing.
- **[Colourways](/info/colourways.html)** and **[One brand, several kinds of communication](/info/kinds-of-communication.html)**: how campaign colourway windows and communication rules keep high-volume series on brand.
- **[CLI batch and automation](/info/cli-automation.html)**: run `lolly batch` and `lolly bom` headlessly in CI, GitHub Actions or n8n with incremental `--changed-only` caching.
- **[AI Agents](/info/ai-agents.html)**: connect Claude, Codex, Cursor or Antigravity over MCP (`lolly_bom`, `lolly_preview_matrix`) or mention `@agent` on an exception cell.
- **[Governed delivery in Lolly Work](/info/work-delivery.html)**: configure scheduled social, DAM, storage, CMP and Git pull request destinations with byte-verified receipts.
