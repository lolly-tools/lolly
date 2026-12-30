# From brand guidelines to a design system

Turn your logos, colours, fonts and written standards into a design system that every Lolly tool uses.

![Lolly Demo in Settings: a finished design system with 33 colours, 3 typefaces, 7 logos and 6 colourways](/info/shots/dashboard-brand.svg)

<!--i:eti-checklist-->
## From a guidelines PDF in five steps

::: steps
- <!--i:eti-clipboard--> **[Collect the files](#what-to-collect)** Logos, colour values, font names and rules.
- <!--i:eti-shapes--> **[Take out the logos](#logos)** Open the PDF in Unpack.
- <!--i:eti-palette--> **[Add the colours](#colours)** Paste the values from the guidelines.
- <!--i:eti-type--> **[Choose the fonts](#typefaces)** Use font files you have a licence for.
- <!--i:eti-badge-check--> **[Check the result](#check-the-result)** Make one piece in three sizes.
:::

::: details Start from your organisation's own systems
**Lolly Work.** Your organisation's design system may be on its Lolly Work instance already. Ask the administrator before you build another. See [Design-system administration](/info/manage/design-system-administration.html).

**An asset library.** Lolly Work can connect a digital asset management system to Lolly tools. See [Use Lolly with your existing DAM](/info/manage/use-with-dam.html). On a connected instance, **Add from… → Organisation library** in Design System Setup brings in logos, PDFs and fonts. In Assets, **Open with… → Open in Unpack** opens a PDF, SVG, AI or PSD file without a download.

**Not yet:** a logo slot keeps a copy of the mark, not a link to the library's file. **Until then:** place the new file again when the library's logo changes.
:::

<!--i:eti-clipboard-->
## What to collect

| Part | Best source | Next best |
|---|---|---|
| **Logos** | Your organisation's own SVG files | The logo in a PDF, taken out with Unpack |
| **Colours** | HEX, RGB, CMYK and spot values printed in the guidelines | Colours Lolly reads from your website |
| **Fonts** | The font names in the guidelines, and the fallback font | The font list for a PDF in Unpack |
| **Rules** | The wording in the guidelines | Leave the rule out and make a note |

Write down the file and page for each value, and note any value you worked out yourself.

<!--i:eti-shapes-->
## Logos

You need each logo the guidelines show: horizontal and stacked, for light and dark backgrounds. If you have SVG files, drop them in the **Logos** room.

### Get a logo out of a PDF

1. Open [Unpack](/#/unpack) and drop the PDF.
2. Open **Logos** and find your logo. The list can include diagrams, icons and other organisations' logos.
3. Press **Send to Logos**. To clean the file first, press **Download SVG**.

You can also tick several logos and colours and send them together. They wait in the **Tray** until you add them to the design system.

::: details Clean a logo taken from a PDF
A logo from a PDF can include other shapes and text from inside its box. Open the SVG in a vector editor and check for:

- **Text**, such as a trademark sign. Keep or delete the text as the guidelines say.
- **A picture**, such as a texture. Delete the picture. A logo that needs the picture is not a vector logo.
- **Colours that are slightly different.** A PDF has print colours and Unpack converts them for the screen. Set each fill to the HEX value in the guidelines.
:::

::: details Long PDFs and files Unpack does not read
- **A long PDF.** Unpack opens on the first 40 pages. Type a range under **Pages**, such as `41` to `80`, and press **Read pages**. In a terminal, use `lolly unpack guidelines.pdf --out-dir=out --pages=4-6`.
- **EPS.** Save the logo as SVG or PDF in a vector editor.
- **An Illustrator file with no PDF content.** Save the file again with PDF compatibility, or as SVG.
- **A swatch file (`.ase`).** Add the file in Design System Setup with **Add from… → Lolly pack or design file**.
- **An older `.penpot` file.** Open the file in a current version of Penpot and export again.
- **An encrypted PDF.** Ask the publisher for an open copy.
:::

<!--i:eti-palette-->
## Colours

Use the values printed in the guidelines. The colours inside a logo can be slightly different.

1. In Unpack, press **Download .md** to get the text of every page.
2. In the **Colours** room, paste the values and press **Add all**. If two pages disagree, note which one you used.
3. Open each swatch. Use **Rename** to give the colour its own name, and **Print substitutes** to set **CMYK** and **Spot colour**.
4. In **Colour roles**, give the main colours a role and check the contrast line under each value. See [Colour roles](/info/brand-studio.html#colour-roles-what-the-colours-are-called).

Here is one colour from Lolly Demo, recorded in full: Spearmint, `#033633`, CMYK 100 31 59 79, spot ink H190_L020_C020 from the freieFarbe HLC Colour Atlas XL.

**Add from…** can also read colours from a website. If the website refuses, save the page in your browser and choose **Saved web page**.

<!--i:eti-type-->
## Typefaces

1. Get the full font file from your organisation or its foundry. A font inside a PDF often has only the characters the file printed.
2. Check the licence before you pass the file on. The SIL Open Font License allows sharing. For a commercial font, each person needs a licensed copy.
3. In the **Type** room, choose a font for Primary, Headings, Code and Italic. See [Type](/info/brand-studio.html#type).

::: details Fallback fonts and font files in a brand pack
If the guidelines give a fallback font, such as Arial, write both names in the token file: `["Harbour Sans", "Arial"]`. See [Design Tokens](/info/design-tokens.html#the-format-a-dtcg-profile).

A brand pack can include its font files, so people have no fonts to install. See [Marks and fonts](/info/brand-pack.html#marks-and-fonts).
:::

<!--i:eti-checklist-->
## Rules

| Rule | Where it goes | What happens |
|---|---|---|
| Colour pairs, text weight, alignment, case, logo backgrounds | The token file | Lolly Design checks each piece before export |
| Clear space, minimum size, voice, photography | A brand skill | People and AI agents read the rule. Lolly does not check the rule. |
| Logo position, margins, a footer line | A Lolly Design template | Each new piece starts from the template |

![The Rules room on Lolly Demo with its four rules, each marked Checked in Design and Required or Advisory](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dusage&width=1440&height=1200&dpi=192&waitMs=2400&cropSelector=%23start-panel-usage&format=svg&walker=1&dark=1&filename=bs-usage-rules)

::: details Write a rule, a skill or a fixed template
- **House rules** go in the token file. See [What the tokens can say](/info/brand-pack.html#what-the-tokens-can-say). `lolly check` checks a saved document.
- **A brand skill** can come from a `DESIGN.md`. Bring the file in with **Add from…**, then press **Keep this skill** in the **Skills** room.
- **A template** can limit what other people change. See [Share a design with rules](/info/create-a-tool.html).
:::

<!--i:eti-badge-check-->
## Check the result

1. Open [Quote](/#/tool/quote-card) and type a quote. In the export panel, try the sizes 1080 by 1350, 1920 by 1080 and 1080 by 1080.
2. In the **Design system** section, switch between **Light** and **Dark** and try each colourway.
3. Export a PDF and a PNG and compare them side by side.
4. In Lolly Design, check the house rules in [Before you export](/info/design.html#before-you-export).

::: try pull-quote lineup-screen ticket
:::

If the export notes list a missing font, install the font in the **Type** room and export again.

<!--i:eti-upload-->
## Put the pieces into Design System Setup

Your first change asks for a name, such as *Harbour Shire Water*. Add logos, colours and fonts in any order. When you finish, press **Export** to save the whole design system as one `.lolly` file. [Open Design System Setup](/#/start).

::: details How the app's own screens change
The app uses your lead colour as its accent, your font and your corner radius. To keep the accent neutral, turn off **Interface follows the design system** in **Settings → Appearance**.

A token file with no `color.chrome` group still colours the app. Lolly works out panels and menus from `color.semantic.surface`, `text` and `muted`, and adjusts text with contrast under 4.5:1. A surface that is too dark or too light for its theme keeps Lolly's own colours. See [App chrome from a design pack](/info/design-tokens.html#app-chrome-from-a-design-pack).
:::

::: details What Lolly does not read yet
- Clear space and minimum size for your own logos. In a Lolly Work partner programme, a partner kit checks a partner's logos ([Partner kits](/info/manage/partner-programmes.html#partner-kits)).
- Which logo goes on which kind of communication ([Cause and advocacy campaigns](/info/kinds-of-communication.html#cause-and-advocacy-campaigns)).
- A logo for each colourway. Tools draw the main logo set ([Expanded](/info/brand-architectures.html#expanded)).
- Token maths and another product's own token names ([Tokens from another product](/info/brand-pack.html#tokens-from-another-product)).
:::

<!--i:eti-map-pin-->
## Where to go next

- [Brand architectures](/info/brand-architectures.html): divisions, products and seasons.
- [One brand, several kinds of communication](/info/kinds-of-communication.html): campaigns, notices and local pieces.
- [Working with partners](/info/partners.html): a partner's logo on your work.
- [Build a brand pack](/info/brand-pack.html): a design system in a source checkout.
