# Start

Set your tools to your own colours and fonts, and reuse the work you already have. You need no account, and making and exporting run on your device.

::: steps
- <!--i:eti-sparkles--> **[Make one file](/info/make-something.html)** A QR code in a few minutes, with every step shown.
- <!--i:eti-palette--> **[Put your brand in](#put-your-brand-in)** Start from one colour, a tokens file or a finished design.
- <!--i:eti-folder-move--> **[Bring in your work](#bring-in-what-you-already-have)** Designs, decks and data you already have, read on your device.
- <!--i:eti-repeat--> **[Make more of the same](#make-many-share-and-automate)** Share a link, fill a spreadsheet or run the tool from a script.
:::

[What is Lolly?](/info/what-is-lolly.html) is a five-minute introduction. [How Lolly works](/info/how-lolly-works.html) shows who does what.

<!--i:eti-palette-->
## Put your brand in

lolly.tools opens in **Lolly Demo**, Lolly's own sample design system ([Meet Lolly Demo](/info/lolly-demo.html)). Your design system replaces Lolly Demo. It is a small set of design tokens (colours, fonts and a few rules) that every tool draws with. Set it once, and everything you make starts on-brand.

Choose the route that matches what you have:

- <!--i:palette--> **One colour.** Open the **Design System Setup** view (`#/start`), name your design system and pick a primary colour. Lolly derives an accessible palette from that colour, with light and dark surfaces, text and accents. Pick a font and you have a working brand.
- <!--i:upload--> **A tokens file.** **Add from…**, at the top of Lolly Design System Setup, takes a DTCG, Tokens Studio or Penpot tokens file, an SVG or a `LollyBrand` pack. The palette fills from the file. While the design system is empty, **Start from a reference** on the Board opens the same picker.
- <!--i:pentool--> **A finished design.** In Lolly Design, choose **Import a design** and drop a Figma, Penpot, Illustrator, InDesign, Affinity, Photoshop, PowerPoint or SVG file ([every format](/info/design-import.html#what-comes-in-from-each-app)). See [Bring in what you already have](#bring-in-what-you-already-have) below.
- <!--i:document--> **Brand guidelines.** For an organisation that already has an identity, [From brand guidelines to a design system](/info/onboard-a-brand.html) takes each part from its standards to a checked piece.

The first time you open the gallery, a small greeting titled **Make it yours** sits in a corner with a row of colour swatches and, on a wide screen, a live mini poster preview. Hover or press a swatch to recolour the poster preview right away and set the start of your design system; **Undo** puts the old colour back. Pressing the mini poster or **Edit this design** opens Lolly Design on that starter poster (where you double-click any text on desktop, or double-tap on a touch screen, to edit the words). **Bring a file** opens a file picker for a design. Any of these, or the close button, puts the greeting away.

![The Colours room of Lolly Design System Setup on a new design system: one live chip, one field and the whole of the first decision](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Eight rooms, used in any order, take the design system further: **Board**, **Colours**, **Type**, **Logos**, **Tokens**, **Files**, **Rules** and **Skills**. Every preview in the app updates as you type. [Lolly Design System Setup](/info/brand-studio.html) covers each room.

Fonts are kept on your device. A Google Font you pick is stored as a brand asset, so your type works offline and nothing is fetched when a tool draws.

### See, switch and share a design system

- **See the active one.** **Settings → Design system** shows the active design system as a cover and pages, read-only.
- **Switch between them.** **Settings → Preferences → Design systems** lists every design system on this device. One organisation can run several design systems, or one with several colourways. [Brand architectures](/info/brand-architectures.html) maps the arrangements.
- **Share one.** Export the design system as a `LollyBrand` pack: one file a colleague imports to get the same palette, fonts and rules.

A design system your build or organisation supplies is **managed**: it shows a lock and stays read-only. To change one, make an editable copy from **Settings → Preferences → Design systems**.

![The Design system tab in Settings: the active design system as a cover and pages](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)

Your design system is DTCG tokens, the format Penpot reads and writes and Tokens Studio brings to Figma. The palette you design with and the palette Lolly applies are one document. [Design Tokens](/info/design-tokens.html) has the details.

::: details For developers: build a brand pack from the command line
`ingest:brand` builds a reusable brand pack in a checkout. It accepts the three containers Penpot and Tokens Studio export: a single `tokens.json`, a directory of per-set files with `$metadata.json` or a `project.penpot` archive.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registers the brand as a profile and builds and validates its catalog. It never changes the default profile: run with `LOLLY_PROFILE=acme` to use the new pack. [Configuration](/info/configuration.html) explains how brand packs and profiles fit together.
:::

<!--i:eti-folder-move-->
## Bring in what you already have

**Lolly Design files.** Finished work from Figma, Penpot, Illustrator, InDesign or any SVG app opens in Lolly Design as an editable layout. Text stays retypable, shapes stay shapes and images land in your library. The file is read in your browser and nothing is uploaded. [Import a design](/info/design-import.html) lists each format and what is kept.

**Decks.** Drop a PowerPoint `.pptx` on Lolly to file its slides as assets. Write a new deck from Markdown in **Lolly Markdown Slides**. [Rebrand a deck](/info/rebrand.html) moves a deck onto your design system.

**Data.** Paste or drop a CSV or JSON table to fill a tool's repeating fields. [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) makes one finished file per row.

### Open a file from a link

A website, asset library or partner portal can send a file straight to the right place in Lolly.
Add `?open=` and the encoded HTTPS address of the file to **Design**, **Unpack** or **Verify**.
The file opens once, using the same controls as a file you chose on your device.

Try these buttons with a small public sample PDF. **Edit** opens its page in Lolly Design,
**Unpack** extracts its contents, and **Verify** examines the file. This sample has no signed
Content Credential; Verify reports that absence.

[![Edit in Lolly](/brand/badges/edit-in-lolly.svg)](/design?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf)

[![Unpack in Lolly](/brand/badges/unpack-in-lolly.svg)](/unpack?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf)

[![Verify with Lolly](/brand/badges/verify-with-lolly.svg)](/verify?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf)

The badges are ordinary links. Copy one onto a website or an asset detail page:

```html
<a href="https://lolly.tools/design?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf">
  <img src="https://lolly.tools/brand/badges/edit-in-lolly.svg"
       alt="Edit in Lolly" width="232" height="48">
</a>
```

```html
<a href="https://lolly.tools/unpack?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf">
  <img src="https://lolly.tools/brand/badges/unpack-in-lolly.svg"
       alt="Unpack in Lolly" width="232" height="48">
</a>
```

```html
<a href="https://lolly.tools/verify?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf">
  <img src="https://lolly.tools/brand/badges/verify-with-lolly.svg"
       alt="Verify with Lolly" width="232" height="48">
</a>
```

For your own file, build the address with `URLSearchParams`. This keeps the file's own query
parameters and signature together:

```js
const fileUrl = 'https://assets.example.com/brochure.pdf';
const destination = new URL('/design', 'https://lolly.tools');
destination.search = new URLSearchParams({ open: fileUrl }).toString();
document.querySelector('#open-in-lolly').href = destination.href;
```

Use `/unpack` or `/verify` for the other actions. A text link works just as well as a badge.
The file must be accessible to the recipient; a link does not grant access to a private library.
On the web, public remote files may pass through Lolly's fetch service, then import and
inspection run on the device. The installed iPhone, iPad and desktop apps download the file directly. Files over 25 MiB or sources that need a separate login can be downloaded and
opened with the file picker. A PDF keeps the importer's existing page, text and image choices.

For the installed app, use a `lolly://` link with the same `open` parameter:

```html
<a href="lolly://design?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf">Edit in the Lolly app</a>
<a href="lolly://unpack?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf">Unpack in the Lolly app</a>
<a href="lolly://verify?open=https%3A%2F%2Flolly.tools%2Fsamples%2Fopen-in-lolly.pdf">Verify with the Lolly app</a>
```

These links need Lolly installed. Offer the corresponding `https://lolly.tools/` link as a
web option. A native file download uses no website cookies or saved Lolly Work session.

[App links and deep links](/info/url-app-links.html#choose-the-right-link) covers library assets,
templates, saved work and installed apps. [File-opening parameters](/info/url-parameters.html#open-a-file-from-another-system)
has the integration details.

### From a one-off to a template

An imported layout is an ordinary Lolly Design session. **Share with rules** turns the session into a tool. You choose which parts other people may change, and they fill in only those.

![Keep the Lolly Design master, choose inputs and limits in an authoring copy, then share a reusable .lolly tool that recipients fill in](/info/diagrams/concepts/share-with-rules.svg)

[Share a design with rules](/info/create-a-tool.html) walks through each step.

<!--i:eti-repeat-->
## Make many, share and automate

- <!--i:download--> **Export.** Tools make SVG, PDF, PNG, JPG, WebP, video and more, at true print sizes when needed. Each tool offers its own formats. See [Export a file](/info/exporting.html).
- <!--i:link--> **Share a link.** A tool's settings travel in its link, so the link reopens the same file anywhere.
- <!--i:layers--> **Make one per row.** Drive a tool from a spreadsheet in [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:cpu--> **Automate.** The same render runs from the [CLI](/info/cli.html), from everyday assistants in [Collaborating with agents](/info/collaborating-with-agents.html), and over MCP or URLs in [AI Agents](/info/ai-agents.html).

A link is a complete request. The type, heading and data table of the chart below were typed into the address bar.

![A bar chart of monthly signups by channel in the design system's colours, every value of which arrived as a query parameter rather than a click](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3Fct%3Dbar%26sty%3Dposter%26pl%3Droles%26transparentBg%3Dfalse%26d%3DMonth%2CWeb%2CApp%2CPartners%250AJan%2C120%2C60%2C25%250AFeb%2C180%2C95%2C40%250AMar%2C265%2C150%2C70%250AApr%2C340%2C210%2C110%250AMay%2C455%2C290%2C160%250AJun%2C560%2C380%2C230%26t%3DSignups%2520this%2520year%26st%3DBy%2520channel%252C%2520January%2520to%2520June%26full&width=1440&height=900&dpi=192&waitMs=4000&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-d3-url-chart)

<!--i:eti-map-pin-->
## Where to go next

- <!--i:people--> **[Create](/info/creators.html)**: making, animating, recording, sharing and exporting.
- <!--i:code--> **[Automate](/info/builders.html)**: design systems, tool authoring, the command line, links and agents.
- <!--i:usercheck--> **[Manage](/info/operators.html)**: running Lolly for a team with Lolly Work.
- <!--i:server--> **[Deploy](/info/operate.html)**: hosting Lolly and Lolly Work.
- <!--i:shieldcheck--> **[Trust](/info/trust.html)**: privacy, security and checking a file yourself.
