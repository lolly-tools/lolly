# Start

Open a finished piece, change the words and export your own. You need no account.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[More examples](/info/examples.html) · [Make your first file, step by step](/info/make-something.html) · [What is Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Put your brand in

lolly.tools opens in [Lolly Demo](/info/lolly-demo.html), a sample design system. Set up your own and every tool uses your colours, fonts and logo.

![The Colours room of Lolly Design System Setup on a new design system: one live chip, one field and the whole of the first decision](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Open [Lolly Design System Setup](/#/start) and start with what you have:

- <!--i:palette--> **One colour.** Pick your main colour. Lolly makes a palette from that colour, with light and dark looks.
- <!--i:upload--> **A tokens file.** **Add from…** takes a tokens file from Penpot or Tokens Studio, an SVG or a `LollyBrand` pack.
- <!--i:pentool--> **A finished design.** In Lolly Design, choose **Import a design** and open a [Figma, Penpot, Illustrator, InDesign or PowerPoint file](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Brand guidelines.** [From brand guidelines to a design system](/info/onboard-a-brand.html) covers a whole identity.

You can stop after one colour. [Lolly Design System Setup](/info/brand-studio.html) explains every room.

::: details See, switch and share a design system
- **See the active one** in **Settings → Design system**.
- **Switch** in **Settings → Preferences → Design systems**. An organisation can have several. [Brand architectures](/info/brand-architectures.html) compares the arrangements.
- **Share** a design system as a `LollyBrand` file. A colleague imports the file and gets the same colours, fonts and rules.
- **A managed design system** comes from your organisation and has a lock. Make a copy to edit one.

![The Design system tab in Settings: the active design system as a cover and pages](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details For developers: build a brand pack from the command line
`ingest:brand` reads a `tokens.json`, a folder of token sets with `$metadata.json`, or a `project.penpot` archive.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registers the brand as a profile and builds its catalog. Run with `LOLLY_PROFILE=acme` to use the new pack. See [Configuration](/info/configuration.html) and [Design Tokens](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Bring in what you already have

- <!--i:pentool--> **Designs** open in Lolly Design with their text and layers editable. [Import a design](/info/design-import.html) lists each format.
- <!--i:document--> **Decks.** Drop in a PowerPoint file and use its slides, or [move the whole deck to your design system](/info/rebrand.html).
- <!--i:layers--> **Data.** Paste a table or drop a CSV file to fill in a chart, an agenda or a set of tickets.

Your files are read on your device. A website can also [open a file in Lolly from a link](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Make many, share and automate

One poster and four rows in a spreadsheet:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Make one for each row** in [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Share a link** that opens the same piece on another screen, or [set which parts people can change](/info/create-a-tool.html).
- <!--i:download--> **Export** for print, screen or video. [Export a file](/info/exporting.html) covers sizes and formats.
- <!--i:cpu--> **Automate** with [an AI assistant](/info/collaborating-with-agents.html), [the command line](/info/cli.html) or [MCP](/info/mcp.html).
