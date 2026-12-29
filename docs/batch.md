# Lolly Batch and Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** makes many versions of one design, such as a poster for each city. **Lolly Multi-edit** makes one change, such as a new date, across several saved designs.

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

Both run on your device and export through the same render path as the tools.

::: note Scaling a multi-channel campaign or content matrix?
If your team is setting up a repeatable content operation across channels, sizes, languages, live Google Sheets or Airtable sources, exception-only review and the Content Calendar, start with the visual walkthrough **[Content Matrix and Campaign Factory](/info/content-factory.html)**.
:::

::: cols
## Batch

- One template or **Campaign plan (BOM)**, many rows and matrix axes.
- Switch between **Table**, **Matrix**, **Calendar** and **Exceptions** in `#/batch`.
- Fill rows by typing, pasting, importing `.csv` / `.xlsx`, connecting **Google Sheets** or **Airtable**, or pressing **Make many versions** inside any tool's Export panel.
- Opens from **Lolly Batch** in the Projects header (`#/batch`).

<a id="multi-edit"></a>
## Lolly Multi-edit

- Two to eight saved designs or Batch rows, side by side as live cards.
- One sidebar edits the inputs they share, then each card's own, or click directly on a card's text, price or logo to focus that field.
- Each design saves back to its source slot or row.
- Opens from **Edit together** in the Projects selection bar, or **Edit side by side** in Batch and Matrix.
:::

<!--i:eti-table-->
## Make many versions of one design

Open the **Projects** view and press **Batch** in its header. The grid starts with one row. Choose a template to start editing its inputs, or use **Import CSV**. The eye beside the template previews that row. Close the preview to return to the same sheet. Opened from inside a folder, Batch returns you to that folder.

![A Batch sheet with four certificates, one name on each row](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

**Fill the rows.** Type into a cell or paste a block from Excel, Google Sheets or another spreadsheet. **Import CSV** adds rows or replaces the batch. When you paste into a cell that holds export settings, Lolly asks which input each pasted column fills. For a connected workbook or sheet, choose **More actions** then **Connect sheet**. Open **Columns** below the grid to show more inputs, or per-row width, height, unit and DPI. A number, text or choice column's **Fill** popover also has a **Design token** section that links one token across the column's rows ([Link many documents at once](/info/token-workflows.html#link-many-documents-at-once)).

**Set the output.** **Export settings** beside **Render** holds the ZIP file name, default format, units and DPI. You can also export the rows as CSV or send them to a print sheet here. A row with its own format, size or file name keeps its own setting.

**Render.** **Render** exports every template row into one `.zip`. With several rows selected, **Apply to selected**, **Export selected CSV** and **Print selected rows** act on those rows only. Clear the selection to work on the whole batch again. **Batch activity** reports each import and render, and folds away.

**Keep the batch.** **Sessions** saves every row of the grid as a named batch session, whatever is selected. The session reopens from Projects. **Folders…** in the same menu opens a Projects folder as rows, one per saved session; each file name carries its folder path.

**Repeat a setup.** After a download, **Make another** in the Export panel offers two starting points for tools that support Batch. **Same settings with a different file** keeps the output settings and asks for a source when the template accepts files or assets. **A different use for this piece** brings the current design into Batch so you can change the size or format.

In Batch, select the rows you want to work on. Open **More actions → Saved setups** or press **Alt+Shift+R**. Name the setup and check which settings to keep from the first row. A setup keeps the template version, format, dimensions, unit, DPI and the settings you check. Save a Batch session if you also need the original content.

**Pin** keeps up to ten setups alongside the ten most recent unpinned setups. Clear unpinned history or all setups from the same menu. On a blank sheet the shortcut opens the first pinned setup. Reopening changes the sheet without rendering or downloading files.

**Apply to selected** shows the file names, sizes and expected count. Preview the longest text and two other samples when available. Rename or uncheck rows for this run, or choose **Edit row** to change the sheet. Check a changed template before including the row. After a failure, **Retry** uses the original revision. To use a correction, edit the row in the same sheet and choose **Review corrected row** in the render tray. This makes a separate package for that output.

::: details Selecting rows and cells
Select rows with their checkboxes, or Shift-click a checkbox for a range. The header checkbox selects the current page, and **Select all *N* rows** takes the rows on other pages too. Selections stay as you move between pages. **Edit input**, **Duplicate** and **Remove** act on the selected rows, and **Undo remove** restores the rows removed last. With two to eight rows selected, **Edit side by side** opens those variations as live cards in Multi-edit. From a focused cell, Shift+Space selects that row and Escape clears the selection.

Drag across cells, Shift-click a cell or use Shift+Arrow keys to select a rectangle. **Copy cells**, or Ctrl+C / Command+C, copies the values for a spreadsheet. Ctrl+A / Command+A from a focused cell selects every visible column on every page; from a row checkbox, the same shortcut selects every row. Selecting cells leaves checked rows checked. Double-click a cell or press Enter to edit its text. Paste a rectangle from the clipboard, or paste one value to fill every selected cell; blank cells and multiline text keep their positions.
:::

### Start from a recording

Choose **More actions**, then **Start from a recording**, and pick an audio or video file. Lolly listens on your device and lists the passages that work alone, best first. The first run downloads the speech model.

1. **Play** a passage to hear the cut.
2. Tick the ones to keep. A kept passage gets arrows that move its start and end one word at a time.
3. Choose **Quotes**, **Audiograms** or both, then **Add**.

Each kept passage becomes a row. A Quote row holds the exact words and leaves the name blank for you to fill in. An Audiogram row holds a sound clip of the passage, saved to your assets, with captions, and renders as an MP4. The words always come from the recording: check names and numbers, because speech recognition can mishear them.

**Content Credentials** is ticked to begin with. Each sound clip then [records the recording it was cut from](/info/exporting.html#content-credentials-c2pa), and so does an Audiogram made from the clip. Untick the box to leave the record out.

The list stays while the tab is open, so you can close the dialog and open the list again. Files up to 250 MB work. To do the same in a terminal, see [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).

### Colourways and themes per row

Each row keeps its own theme choices: light or dark, and a colourway when the design system has them. A row opened from Projects, a folder or a saved batch renders and previews in the choices its session was saved with. The print sheet, a duplicated row and a filled row keep them.

A CSV carries the choices in a `_themes` column after the size columns. The column has the same JSON as the `_themes` link parameter, for example `{"":"dark","colourway":"beach"}`. A blank cell, or `{}`, means the design system's defaults. The column is written only when some row has choices. On import, a cell that is not valid theme choices is listed as an issue and its row renders in the defaults.

From a terminal, `lolly batch rows.csv --document=card.json` reads the same `_themes` column. A `theme` column takes one colourway or theme by name instead, such as `beach` or `dark`. `--theme=<name>` or `--_themes=<json>` on the command sets the choice for every row, and a row's own cell is laid over that choice group by group, so a run in one colourway can still have a dark row. A name the design system does not declare stops the batch before any file is written. `--themes` is refused there, because that flag writes a file per theme and a batch writes a file per row. `--export=<format>` or `--format=<format>` sets the format of every row, and a row's own `format` cell wins.

::: note Set a row's choices in the CSV
The grid has no control for changing a row's choices yet, so set them in the CSV or in the saved session.
:::

### A language for each row

A tool that prints its own wording, such as Certificate, can take a `language` column with a short language code such as `de`, `ja` or `ar`. Each row then prints its wording and date in that language. Arabic and Urdu rows are laid out right to left. A blank cell follows the app's language. A language Lolly has no translation for yet prints in English, date included, so a certificate is never half translated.

### Translate rows

1. Tick the rows and press **Translate**.
2. Pick the languages. Each row gets a copy per language, under the original.
3. Open **Exceptions**. Correct a draft in the sheet, or press **Accept** when the wording is right.

In a browser with a built-in translator, currently Chrome and Edge on a computer, the drafts are written on your device and your text is not sent anywhere. The browser downloads a language the first time you use one. In other browsers, and for a language the browser does not have, the copies keep the original text for a person to translate.

Links, `{{placeholders}}`, the names in a row's own name fields and the names in your design system's **Writing** room stay as they are. Exceptions lists each draft nobody has accepted, a number that changed, and text that is now cut off or very small in the design. It does not find text that covers something else, so look at the preview too.

To work with a translator, press **Translate** again and choose **Export**. They fill in the translation column of the CSV, and **Import** puts the text back in the matching rows.

Translation covers text fields and post wording. Tables inside a row, and Design layers without a named field, keep the original text.

### Batch, or Render folder

To re-render sessions you have already saved, select them in Projects and use **Render selection**, or **Render folder** for a whole folder. [Find and recover your work](/info/find-your-work.html#find-something-you-saved) covers both.

<!--i:eti-layers-->
## Edit several saved designs together

Tick between two and eight saved sessions in **Projects** and choose **Edit together** from the selection bar, or select two to eight variations in **Batch** or **Matrix** and choose **Edit side by side**. They open side by side as live cards at `#/multi?s=<slot>,<slot>…`. Each card is a real render of its session and shows what will export.

One sidebar drives them all:

- <!--i:sliders--> **Shared** comes first: every input that two or more of the sessions declare the same way (same id, type and constraints, the rule the batch grid uses for its columns). A change to a shared control reaches every session that declares the input, live on every card. Two sessions of the same tool share everything; two different tools share only their common inputs. The Shared card's **Input actions** menu links a design token in every session that declares the input.
- <!--i:document--> Below the Shared card, **one folded card per session** holds all of that session's own inputs, as in the tool's own sidebar, with a compact export block: **Format**, **W** / **H**, **Unit**, **DPI** and **Download**. That Download saves the session first, then renders the file with the same file name, format and Content Credentials it would have from the tool.
- <!--i:search--> **Filter inputs…** at the top narrows the controls on every card at once.

Click any card (or press Enter on the card) to open that session's sidebar card. Click directly on text, a price or a logo inside a variation preview to focus its input control; **Alt+Click** focuses the matching control in **Shared** instead. While editing an input, press **Alt+ArrowUp** or **Alt+ArrowDown** (or the **‹** and **›** steppers on the field) to move to that same field on the previous or next variation.

When variations have several pages or artboards, each card and the grid bar above the stage offer a **Page ‹ 1 / *N* ›** stepper so you can inspect one card's page or step every card together. For animated or video variations, the grid bar adds a synced **Play / Pause** button and a shared timeline scrubber so every variation plays and scrubs in step.

**Save all** writes every session back to its own slot. **Download all** saves first, then renders the set into one zip, as **Render selection** does in Projects, and offers the optional password lock.

Each card draws in its own session's theme choices, including a tool placed inside the design. The app around the cards keeps its own colours. **Save all**, the downloads, **Batch grid** and **Send to Print Sheet** keep each session's choices.

### Limits

- **Eight at most.** Every card mounts its own live runtime, and eight cards stay responsive. A link that asks for more, or for a session that no longer exists, says so and does not half-load.
- **The link is local.** It names your own saved slots and reopens that set on this device. It is not a share link.
- **For anything bigger,** choose **Edit as sheet** in the same selection bar. It opens the selection as rows in the batch grid (`#/batch?s=…`), with no size limit and no same-tool rule. Folders stay out of both: open a folder in the grid with **Sessions → Folders…**, or render one with **Render folder** in Projects.
- **Search does not reach Lolly Multi-edit.** It is the only view the search bar does not cover.

<!--i:eti-map-pin-->
## Where to go next

- **[Export a file](/info/exporting.html)**: the formats, sizes and print settings each row can use.
- **[Templates](/info/templates.html)**: starting points that make a good first row.
- **[Find and recover your work](/info/find-your-work.html)**: Projects, folders and rendering what you saved.
