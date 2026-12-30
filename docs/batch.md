# Lolly Batch and Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** makes many versions of one design, such as a poster for each city. **Lolly Multi-edit** makes one change, such as a new date, across several saved designs.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Make many versions of one design

::: steps
- <!--i:eti-image--> **Choose a design.** In a tool's Export panel, press **Make many versions**, or open [Lolly Batch](/#/batch) and choose a template.
- <!--i:eti-table--> **Fill the rows.** Type, paste cells from a spreadsheet or press **Import CSV**.
- <!--i:eti-eye--> **Look at a row.** Press the eye beside its template.
- <!--i:eti-download--> **Press Render.** Every row downloads in one `.zip`.
:::

![A Batch sheet with four certificates, one name on each row](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

For a campaign across channels, sizes and languages, use [Content Matrix and Campaign Factory](/info/content-factory.html).

::: details Fill rows from Excel, Google Sheets or Airtable
- **Paste** a block of cells, or import a `.csv` or `.xlsx` file. The import adds rows or replaces the batch.
- **Connect a sheet** with **More actions**, then **Connect sheet**, for Google Sheets, Airtable or a workbook.
- **Columns**, below the grid, shows more inputs. A column's **Fill** button fills the whole column, and **Design token** there links a colour or a size to a token ([Link many documents at once](/info/token-workflows.html#link-many-documents-at-once)).
- If you paste into a cell with export settings, Lolly asks which input each column fills.
:::

::: details Set file names, formats and sizes
**Export settings**, beside **Render**, has the ZIP file name, the default format, the units and the DPI. You can also export the rows as CSV there, or send them to a print sheet.

Open **Columns** to give each row its own width, height, unit and DPI. A row with its own format, size or file name does not use the defaults.
:::

::: details Selecting rows and cells
- **Rows.** Tick a row, or Shift-click a second tick box for a range. The top tick box selects the page, and **Select all *N* rows** adds the other pages. Then use **Apply to selected**, **Edit input**, **Duplicate**, **Remove**, **Export selected CSV** or **Print selected rows**. **Undo remove** brings the last rows back.
- **Cells.** Drag, Shift-click or use Shift+Arrow keys. **Copy cells** (Ctrl+C or Command+C) copies them for a spreadsheet. One pasted value fills every selected cell.
- **Keys.** Enter edits a cell. Shift+Space selects its row. Ctrl+A or Command+A selects every cell on every page, or every row from a tick box. Escape clears the selection.
:::

::: details Save a batch, or open a folder as rows
**Sessions** saves every row of the grid as one batch in Projects. **Folders…**, in the same menu, opens a Projects folder with one row for each saved piece.
:::

::: details Use the same settings again
After a download, **Make another** in the Export panel has two choices. **Same settings with a different file** keeps the output settings. **A different use for this piece** opens the design in Batch to change its size or format.

To save a setup in Batch, select rows and open **More actions → Saved setups**, or press **Alt+Shift+R**. A setup has the template version, format, size, unit, DPI and the settings you tick, without the content. **Pin** keeps up to ten setups beside the ten most recent.

**Apply to selected** shows the file names, sizes and samples before you render. If a row fails, **Retry** renders the original again. To use a correction, edit the row and choose **Review corrected row**.
:::

::: details Batch, or Render folder
To render saved pieces again without a grid, select them in Projects and choose **Render selection**, or choose **Render folder** ([Find something you saved](/info/find-your-work.html#find-something-you-saved)).
:::

### Start from a recording

Turn a talk or an interview into quote cards and audiograms.

1. Choose **More actions**, then **Start from a recording**, and pick an audio or video file.
2. **Play** each passage and tick the ones to keep.
3. Choose **Quotes**, **Audiograms** or both, then **Add**. Each passage becomes a row.

Check names and numbers, because speech recognition can mishear them.

::: details File size, speech model and Content Credentials
Lolly finds the passages on your device. The first run downloads the speech model. Files up to 250 MB work. The arrows on a passage move its start and end one word at a time.

A Quote row leaves the speaker's name blank for you to fill in. An Audiogram row has captions and renders as an MP4, and its sound clip is saved to your assets.

While **Content Credentials** is ticked, each clip and audiogram [records the recording it came from](/info/exporting.html#content-credentials-c2pa). In a terminal, use [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourways and themes per row

Give each row its own colourway, or light and dark, in the CSV's `_themes` column. For example, `{"":"dark","colourway":"beach"}`. The grid has no control for this yet. A row from a saved piece keeps the choices that the piece was saved with.

::: details Blank cells, errors and the terminal
A blank cell or `{}` uses the design system's defaults. A cell that Lolly cannot read is listed as an issue, and its row uses the defaults.

In a terminal, `lolly batch rows.csv --document=card.json` reads the same column.

- A `theme` column takes one name, such as `beach` or `dark`. A name that the design system does not have stops the batch before any file is written.
- `--theme=<name>` or `--_themes=<json>` applies to every row. A row's own cell is used first.
- `--export=<format>` or `--format=<format>` sets every row's format. A row's own `format` cell is used first.
- `--themes` does not work with a batch, because it writes one file for each theme.
:::

### A language for each row

A tool with wording of its own, such as Certificate, can have a `language` column with a code such as `de`, `ja` or `ar`. The wording and the date are then in that language. Arabic and Urdu read from right to left. A blank cell uses the app's language, and a language with no translation prints in English.

### Translate rows

1. Tick the rows and press **Translate**.
2. Pick the languages. Each row gets a copy for each language.
3. Open **Exceptions**. Correct a draft in the sheet, or press **Accept**.

Chrome and Edge on a computer write the drafts on your device, and your text is not sent anywhere. In other browsers, the copies keep the original text for a person to translate.

::: details What is translated, and work with a translator
The first use of a language downloads that language to the browser.

Links, `{{placeholders}}`, names in a row's name fields and the names in your design system's **Writing** room stay as they are. Tables inside a row, and Design layers without a named field, keep the original text.

**Exceptions** lists drafts that nobody has accepted, numbers that changed, and text that is cut off or very small. It does not find text that covers something else, so look at the preview too.

For a translator, press **Translate** again and choose **Export**. They fill in the translation column of the CSV, and **Import** puts the text in the matching rows.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Edit several saved designs together

1. In **Projects**, select two to eight saved designs and choose **Edit together**. In Batch, select rows and choose **Edit side by side**.
2. Change an input under **Shared**. Every design with that input changes.
3. Click a card to change that design alone.
4. Press **Save all**, or **Download all** for one `.zip`.

Each card keeps its own colourway and its own light or dark look.

::: details Shared inputs, single designs and keyboard steps
- **Shared** has the inputs that two or more designs have in common. Two designs from one tool share every input.
- Each design has its own folded card with its other inputs, its format, its size and **Download**.
- Click text, a price or a logo on a design to go to its input. **Alt+Click** goes to the same input under **Shared**.
- **Alt+ArrowUp** and **Alt+ArrowDown** move to the same field on the previous or next design.
- **Filter inputs…** narrows every card at once. **Input actions**, under **Shared**, links a design token in every design.
- **Page** steps through designs with several pages. **Play / Pause** and the timeline run every video together.
:::

::: details Limits
- Lolly Multi-edit opens up to eight designs. For more, choose **Edit as sheet** in Projects to open them as rows in Batch.
- A `#/multi` link works on your own device only. You cannot share the link.
- Folders do not open in Multi-edit. The search bar does not cover Multi-edit.
:::

<!--i:eti-map-pin-->
## Where to go next

- [Export a file](/info/exporting.html)
- [Templates](/info/templates.html)
- [Find and recover your work](/info/find-your-work.html)
