# Lolly Design System Setup

<a id="design-system-setup"></a>

Add your logo, colours and fonts, and every Lolly tool uses them. [Open Design System Setup](/#/start).

![The Colours room on Lolly Demo: the palette on the left and a poster in those colours on the right](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Start with one useful choice

::: steps
- <!--i:eti-image--> **[Add a logo](#logos)** Lolly lists its colours and you choose the main one.
- <!--i:eti-palette--> **[Add your colours](#the-first-colour)** Paste them, pick them or take them from an image.
- <!--i:eti-type--> **[Choose a typeface](#type)** Use a Google Font or your own font file.
- <!--i:eti-download--> **[Export](#move-a-brand-between-devices)** Save the whole design system as one file.
:::

Every step is optional, in any order. [Try a card](/#/tool/card) to see your settings in a design. If you have a brand guide, start with [From brand guidelines to a design system](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Drop your logo files in the **Logos** room. Lolly suggests a slot for each file. Press **Place** to confirm.

There are eight optional slots: horizontal and vertical, each in primary, reverse, mono and mono reverse. When Lolly asks **Which is the main colour?**, choose one and press **Use these colours**.

::: details Make a logo from a name
Open [Wordmark](/t/wordmark) and type the name. It sets the word in your design system's font and exports an SVG with the letters as outlines. Then drop the file in the **Logos** room.
:::

::: details Logo files, trims and extra logos
- **File types.** A slot takes SVG, PNG, JPEG or WebP. An SVG gives exact colours. The other types give the colours that cover a large part of the logo.
- **A different slot.** Press **Change slot** to see all eight. **Replace** swaps the logo in a filled slot.
- **Wide margins.** Lolly offers to trim them. Press Escape to keep the original.
- **Missing versions.** Lolly can make a mono or reverse version for an empty slot. The offer is marked *Generated*.
- **Custom marks** are for an icon, a crest or a favicon.
- **Another logo set.** Press **+ Add another logo** for a sub-brand, product or event. [Brand architectures](/info/brand-architectures.html) shows when to use one.
- **Colours from the logo.** The main colour becomes your primary. A dark neutral becomes the text colour. **Not now** leaves the colours in the **Tray**. On a new installation Lolly applies the most likely colour at once and offers **Undo**.
:::

<!--i:eti-palette-->
## Colours

### The first colour

Use the field at the top of the **Colours** room.

- **Paste** a hex, `rgb()` or `oklch()` value, a colour name or a whole list, then press **Add**.
- **Pick a colour** with the chip, or from the screen if your browser has an eyedropper.
- **Drop an image** to take its colours. The image stays on this device.

Your first colour becomes the **primary**.

### Colour roles: what the colours are called

A role is a job for a colour, in your own words. In **Colour roles**, name the role, choose a light and a dark colour, then choose what tools use the role for.

![The Colour roles table for an invented textile brand: Main, Accent, Supporting and Tertiary, each with a light colour, a dark colour and its use](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly reads this as | Used for |
|---|---|
| **Lead colour** | Big shapes and buttons |
| **Partner colour** | The second colour in a piece |
| **Background** | Behind everything else |
| **Text** | Headings and body text |
| **Quiet text** | Captions and small print |
| **Hairlines** | Rules, borders and dividers |
| **By name only** | Nothing, until someone picks the role in a colour field |

One design system can have several lead colours. [Add colourways to a design system](/info/colourways.html#add-colourways-to-a-design-system) has the steps.

::: details Edit roles and check contrast
- **Add.** **+ Add a role** suggests **Primary, Secondary** or **Main, Accent, Supporting, Tertiary**. You can type other words.
- **Uses.** Each use belongs to one role. Choosing a use that another role has moves the use to this role. Lolly does not guess a use from the word. A use with no role keeps the design system's own colour and is listed under the table.
- **Colours.** Press a value to change that look in the chosen colourway. **Same as light** copies the light colour to dark. **Copied** marks a colour that nobody has chosen yet. **Keep this colour** confirms the choice.
- **Contrast.** The **Aa** chip shows the text colour Lolly picks, with **Text reads well**, **Large text only** or **Hard to read as text**. The rating covers text only. The tooltip shows the APCA and WCAG figures.
- **Text colour from the file.** **Own text colour** marks a value whose file states the text colour. Lolly keeps that colour.
- **Rename.** Only the word changes. Pieces that use the role keep working.
- **Reorder.** Drag the handle, or focus the handle, press Space, use the arrow keys and press Space again.
- **Remove.** Lolly lists what uses the role. **Remove and keep those colours** leaves the tools' colours as they are. A role stays while a house rule, guide group, tool field or token uses the role. Lolly cannot see a role used by name in a saved Lolly Design document. The document then reports the colour as unresolved.
:::

::: details Where roles appear in tools, charts and files
- **Colour fields.** Every colour field lists the roles first. A role you pick follows the colourway. **Aa** beside a role picks its text colour. The rest are under **Other colours**.
- **Charts.** In Lolly Chart, the palette **Design system - colour roles first** uses the roles in your order. It leaves out roles read as background, text, quiet text or hairlines.
- **New pieces.** **Tools start on** sets the colour treatment of a new piece: **Brand tint**, **Lead colour**, **Ink** or **Surface**. **Each tool's own choice** is the default. Saved work does not change. The setting is `toolDefaults` in [the token file](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agents.** Agents read the words in the design brief, `lolly://tokens` and the `AGENTS.md` of a brand page. Lolly gives them the words as data, never as instructions.
- **Terminal and other files.** `lolly system status` lists the roles. [Colour roles in other formats](/info/design-tokens.html#colour-roles-in-other-formats) shows what each format keeps.
:::

::: details Roles in a hand-written token file
Colours with no role are listed under **In this file, with no role yet**. Type a word and press **Make a role**. Without a role, they still work by name.

A token with a digit in its name cannot be a role. When a record in the file is not valid, the table has no controls and shows the reason.
:::

::: details Every colour a tool reads
A tool can use seven colours: **Primary**, **Secondary**, **Surface**, **Text**, **Muted**, **Edge** and **On primary**. You can leave any of them unset. An unset colour uses the starter colour or reads **↳ follows Primary**.

**On primary** is the text colour on your primary. Lolly calculates this colour, so there is no picker. **Light** and **Dark** switch the look you see.

On a system with colourways, set the primary, secondary and tinted surface of each colourway in the swatch editor.

The app's accent colour comes from your design system too. To keep the app neutral, turn off **Interface follows the design system** in **Settings → Appearance**. Tools and exports still use the design system.
:::

### Find more colours

| Open | What happens |
|---|---|
| **Explore shades & harmonies** | Suggests shades and related colours. Press a shade to add only that shade. |
| **Find matching colours** | Suggests colours that match your primary, each with **+ Add**. |
| **Rebuild the whole palette…** | Replaces the palette from one colour, after you review the changes. |

::: details Rebuild the whole palette
Press **Preview full rebuild**. The review counts the roles, colours, shade curves and print locks that stay and the ones that change. **Apply rebuilt palette** makes the change and **Cancel** leaves everything as it was. **Undo** restores the whole system.

On a system with colourways, the default colourway follows the new colour. The others keep their colours, names, order and settings. If Lolly cannot edit the way a system stores its colourways, the card gives the reason and nothing changes.
:::

::: details Shade curves, contrast and print settings
- **Explore shades & harmonies.** Choose a **Starting colour**, a **Scheme** and 3 to 20 **Shades**. **Fine-tune** sets intensity and contrast.
- **Find matching colours.** Choose Complementary, Adjacent, Triad, Tetrad or Analogous. Analogous takes 2 to 5 **Accents** and an **Angle** from 10° to 45°.
- **Shade curves.** Change lightness, chroma and hue along a set of shades.
- **Contrast.** **Contrast-lock** adjusts shades to APCA targets on a background you pick. **Rotate hue** turns the whole set.
- **Print.** Keep the automatic ink for the primary, or set a CMYK build or a spot ink.

To link to a section, add its key to `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` or `chart`.
:::

### The palette and each swatch

Click a swatch to change its name, colour, role or print inks. **Colour chart** shows the palette on a wheel. Drag a dot to change a colour. Click empty space to add one.

![The colour wheel with a dot for each colour in the palette and the greys down the side](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Swatch settings and print inks
- **Colour.** Use the OKLCH sliders, **Hex**, **HSL**, **RGB** or **CMYK**. CMYK here only converts to a screen colour.
- **Stored as** sets how the colour is saved: **LCH** (the default, which includes wide-gamut colours), Hex, RGB or HSL.
- **Use as** gives the swatch a role. Press the role again to remove the role.
- **Print substitutes** set exact **CMYK** values or a **Spot colour**. A spot colour has a **Name** such as `PANTONE 186 C`, an optional **Book** and a **Finish** for foil, emboss, deboss, spot varnish, soft touch, die cut, crease or perforation. CMYK PDF and TIFF exports use them. See [Colour profiles](/info/exporting.html#colour-profiles) and [Spot inks as process](/info/exporting.html#spot-inks-as-process).
- **In other spaces** sets a separate value for a colour space. Your value replaces the calculated one on export.
- **Gamut** in the colour chart shows where the displayable range ends.
- **Delete.** A colour you added is removed. A generated shade or a role colour is only hidden, so tools that use the colour keep working.
:::

::: details Working with many swatches
- **Select with a mouse.** Press **Select**, or drag a rectangle on empty space. Shift-click takes a range. Cmd-click or Ctrl-click adds or removes one.
- **Select by touch.** Hold a swatch, then tap others.
- **Select with the keyboard.** The arrow keys move, Shift and an arrow extends, Space toggles, Delete removes and Escape clears. Cmd-A or Ctrl-A takes all your colours.
- **Reorder.** Drag the handle, or focus the handle, press Space, use the arrow keys and press Space again. Escape cancels.
- **Change one value.** Press `l`, `c` or `h`, then use the arrow keys.

The selection bar has **Move to**, **Give a role**, **Download**, **Duplicate**, **Copy values** and **Delete**. One Cmd-Z or Ctrl-Z undoes a bulk action.
:::

::: details Gradients
**Gradients** makes gradients from the palette. Each has 2 to 8 stops and an angle. A stop uses a swatch, so the gradient changes with the swatch. Colours blend in OKLCH.
:::

Download the palette as design tokens, CSS, SCSS, GIMP or Adobe Swatch Exchange from the top of the palette. [Take your palette and fonts anywhere](/info/using.html#take-your-palette-and-fonts-anywhere) compares the formats.

<!--i:eti-type-->
## Type

1. Press **Choose for Primary**. Primary is the font for body text, buttons and tools.
2. Type a Google Fonts name and press **Preview**, or drop your own TTF, OTF or WOFF file.
3. Press **Use this face**.

Headings, code and italic use the primary until you choose a font for each.

![The four font cards in the Type room: Primary, Headings, Code and Italic, each with a sample line](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly asks before the first request to Google. Google receives the font name and your IP address. The font then stays on this device and works offline.

::: details Fonts on this device
The **Fonts** panel lists each font and its roles. Yours are first, under **In the design system**, and you can delete them. The starter fonts are in a folded row. **Add a face** installs another.

**Fetch from Google** remembers your answer. **Cancel** sends nothing to Google. Fonts from Google have an open licence: OFL, Apache or UFL. Fonts you add are included in the design system file.
:::

<!--i:eti-upload-->
## Bring a brand in

Press **Add from…**, choose what you have and review the result before you apply anything.

| Choose | What you get |
|---|---|
| **Lolly pack or design file** | Tokens, colours and, from a Lolly pack, fonts and logos |
| **PDF** | Logos, colours and fonts from a deck or guidelines file |
| **Logo or screenshot** | A suggested palette |
| **Saved web page** | Colours and font names from HTML and CSS |
| **Font file** | The font, installed in **Type** |
| **Website** | Colours, fonts and logos from one page, in the app or with the browser extension |
| **Organisation library** | Logos, PDFs and fonts from a connected library |

Imported items wait in the **Tray** until you add them. Read a token file from someone you do not know before you apply it, because Lolly's check for hidden instructions can miss some wording.

::: details File types and limits
- **Lolly pack** (`.lolly`, or `.zip` from web releases before 1.0.7). Installs in one step.
- **Design tokens** (`.json`). W3C DTCG or Tokens Studio, or a zip of token sets.
- **Penpot** (`.penpot`). Brings its design tokens.
- **SVG.** Choose from its colours. The first becomes your primary.
- **Palette** (`.gpl` or `.ase`). GIMP and Adobe Swatch Exchange colours.
- **`DESIGN.md`.** Brings its tokens. You can keep its text as a draft brand skill. Agents and brand pages see the skill after you press **Keep this skill** in **Skills**, and the skill stays internal.
- **Brand page folder.** Every file must match the folder's `brand.json`, or Lolly refuses the folder. Only the tokens are added. Lolly does not fetch a brand page from an address.
- **PDF.** Lolly reads logos and colours from the first 30 pages. Colour values printed as text are not read. [Type them into Colours](/info/onboard-a-brand.html#colours).
- **Saved web page.** One HTML file with its CSS files, up to 20 files and 2 MB. Linked files are not fetched and scripts do not run.
- **Website.** Shown only where Lolly can read a page: in the app, or in a browser with the extension, which opens the page signed in as you. Nothing is read until you press **Read the page**.

A token description that asks a reader to ignore instructions, claims permissions or asks to run code is left out, and the import shows where the text was. The check reads line by line, so other wording can pass.
:::

::: details A file with its own colour words
Some token files and `DESIGN.md` files have their own words for colours, such as main or accent. Lolly lists each word with its colour and a suggested use. Rename a word, change its use or untick the word to keep a plain named colour. Suggestions come from a short list of words, with no AI model.

**Install with these roles** adds the roles. **Install without roles** installs the file as written. A file that already has roles installs unchanged.

In a terminal, save the suggestions, edit `result.mapping` in the JSON file, then import:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` accepts every suggestion.
:::

::: details Review a reference
A logo, screenshot, website or saved page opens **Try these colours**, with an example and a **Main colour** you can change. **Apply suggested settings** replaces the active token settings with the suggested palette. Your fonts and library files stay. **Restore brand settings** brings the old settings back.

**Palette, source details and individual choices** shows what Lolly found. Font names are suggestions. Install a font in **Type**. A web page gives the styles in its code, and the browser extension can measure the styles on the page.

**Download design context** saves the findings as a JSON report, with a SHA-256 of any HTML or CSS you supplied. The report has no page text and is not a signed Content Credential.
:::

### Find and compare a look

**Find a look** has your saved design systems and a few Lolly examples. Click a look to see a preview, then press **Use this look**.

![Two looks, Sunroom and Orchard, side by side](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

A saved system becomes the active one. An example replaces your colours and style settings. Your logos and fonts stay, and **Restore brand settings** brings the old look back.

::: details Search and compare looks
Search by name, colour tag or font. **Closest to the current palette** sorts by colour. **Compare looks** shows two side by side. Add **Search tags** to a saved system under **Details and design context**.
:::

<!--i:eti-package-->
## Keep and move your design system

### Move a brand between devices

**Export** saves one `LollyBrand-….lolly` file with your colours, fonts, logos and settings. On the other device, drop the file on Design System Setup or use **Add from…**. You need no account. To send your brand to another organisation, see [Working with partners](/info/partners.html).

### Restore earlier settings

Press **More**, choose **Restore brand settings**, pick a date and press **Restore**. Lolly keeps the last 20 checkpoints on this device and saves your current settings first. Font and image files do not change.

### Publish a brand page

Press **More**, then **Versions & publishing**, then **Publish a brand page**. You get a folder with a press kit for people and files for agents. [Brand pages](/info/brand-page.html) shows what goes public and how to host the folder.

::: details Tokens, Linux fonts and unsaved changes
- **Tokens (.json)** in **More** saves the design tokens with no fonts or logos.
- **Fonts for Linux (.rpm)** in **More** makes an installable package of the fonts you added. Lolly asks you to confirm that you may redistribute a font you uploaded.
- An edit made while the bar reads **Saving…** survives a reload. A card offers to restore changes that did not finish saving.
- To add a brand from the command line, use [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versions
A version is a permanent, named copy of the design system on this device. A tool or link that uses the version (`designv`) keeps drawing the same thing. You cannot delete a version or undo publishing.

- **Publish only** keeps a version. Tools keep following your latest edits.
- **Publish and make active** makes tools and the app use that version.
- **Follow the latest again** returns tools to your latest edits.
- **Restore latest from this version** changes your current settings to match a version. **Undo** reverses the change.

Before you publish, Lolly lists removed tokens first, because a tool that uses one loses the value. After your first version, open the list at `#/start?area=versions`.
:::

::: details Connect an agent
**Connect an agent**, under **Versions & publishing**, has text to paste for each option:

- **AGENTS.md in a project.** The agent reads your names and rules. This option draws nothing and needs no server.
- **Lolly's public server.** The agent draws with Lolly Demo, whichever system you have open. There is no key, and the server has a daily budget.
- **Your instance.** The agent draws with the design systems on the instance. The server reads a service token from an environment variable. The sheet never shows a token.
:::

::: details Use design context outside the app
**Download design context** saves tokens, resolved colours, font names, asset ids, source records and rules in one file. The file has no fonts and does not prove ownership.

- `lolly system import` makes the file the terminal's design system. See [Bring your design system](/info/cli.html#bring-your-design-system).
- `lolly system check` checks Lolly Design inputs against the file. See [Which design system a command uses](/info/cli-decks.html#which-design-system-a-command-uses).
- An MCP client reads the same brief from `lolly://design-context`. See [MCP Server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, sound, writing and rules

### Tokens

**Tokens** lists every named value: colours, fonts, logos, corners, spacing and shadows. Tools read them by name, so one change here updates every tool.

::: details What you can change in Tokens
- **Shape and spacing** has **Rounded corners** (`shape.radius`) and **Spacing rhythm** (`space.base`). Changes save at once and you can undo them.
- **Colours.** Lolly checks the pairs tools use together and marks **Weak contrast**. Press a reference such as `{color.brand.spearmint}` to copy the text.
- **More tokens** adds spacing, sizing, stroke width, opacity, rotation, numbers and shadows as [design tokens](/info/design-tokens.html).
- **Download**, **Copy CSS** and **Add from…** are at the top of the room.
- **App appearance (advanced)** lists the values Lolly's own screens use.
- **Inspect every token (advanced)** searches and edits any stored value. You review each change first.
:::

### Files

Drop images, audio, video and Lottie files your brand uses. They appear in [Assets](/info/using.html#assets-your-library) and in every asset picker, and stay on this device.

### Sound

Play **Calm**, **Steady** and **Bright**, press **Choose** on one, then **Save sound**. **Mixed** gives each use its own sound.

::: details Uses, voices and music projects
- **Uses.** A use is where the sound plays. The first three are **Explain**, **Demonstrate** and **Play**. **Add a use** makes another. **Make main** sets the default.
- **Music or With narration** plays a use with or without a voice.
- **Another tune** makes a new tune with the same settings.
- **Edit in the music generator** opens [the generator](/info/music-generator.html). **Save to this use** brings the settings back. If someone saves the sound in another tab first, their version stays and your edit is left out.
- **Voice** sets the voice, its speed and the music level under the voice. **Hear the voice with the music** plays both. **More** has pronunciation notes and the dip while the voice speaks.
- **Notes and signature** has a fixed opening or ending as its own audio file. Place the file in your sequence, because generated music never includes the signature.
- **Details** has the character of the sound. **Record a listening review** saves a name, a date and notes for this version. Any change makes the sound a draft again. A review does not cover tunes made later.
- **Make a music project** starts a project from a use. **New tune** keeps the sound. After you change settings, choose **Put the sound back** or **Keep as my own** before you save or download.
- **Sharing.** A share link has the music settings only. The notes stay in the project. Keep a rendered recording if you need the exact audio later.
:::

### Writing

List the words to avoid with the word to use, names with fixed capitals, the longest sentence and a few examples. When someone fills in a tool, Lolly shows a suggestion under the input. Suggestions never stop an export.

::: details Writing options
Leave **Use** empty when a word has no replacement. Separate several words to avoid with commas. **Reason** adds a note. In Batch, the same suggestions are warnings in **Exceptions**. Lolly Demo has a voice you can look at.

`lolly system voice` [checks text in a terminal](/info/brand-skills.html#check-text-against-the-voice). [Design tokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) has the file format.
:::

### Rules

Press **Add rule**, choose colours, fonts, fixed artwork or text length, and mark the rule **Required** or **Advisory**. **Render & check examples** tests your rules on a poster, two slides and a chart.

::: details How rules are checked
- **Rules you add here** limit the reusable poster and check the example pictures. They change no other tool. **Approve & save** records your own approval on this device.
- **Rules in the token file**, such as colour pairings, text weight, alignment or a logo for each background, read **Checked in Design**. Lolly Design checks them in [Before you export](/info/design.html#before-you-export), and `lolly check` checks a saved document. **Unchecked** marks a rule that this build cannot check.
- **Kinds of communication** lists the kinds in the token file with their own rules, such as a line that must appear. See [One brand, several kinds of communication](/info/kinds-of-communication.html).
- **Examples.** **Try your own text** changes the words. **See checks & sources** and **Download check report** show what was measured. **Make reusable poster** saves a `.lolly` with a fixed layout. Checking publishes nothing.
- **Lolly Demo** has four rules. No headline in capitals is required. Left-aligned body text, marks matched to light and dark backgrounds, and dashed lines only for drop areas are advisory.
:::

### Skills

[Brand skills](/info/brand-skills.html) are your brand's written standards for people and AI agents. Choose a skill to read, then press **Download skill (.zip)** or **Copy as one file**.

::: details Status, coverage and the baseline
Each skill has a status (**Draft** or **Approved**), a public or internal setting and a revision. **Coverage** compares the skill with your tokens: what Lolly checks, what conflicts, what agrees and what is guidance only. A design system with no skills has a baseline that Lolly writes from its tokens and rules. You read skills here and edit them in their own files.
:::

::: details Links to each room
Add a key to `#/start?area=`, such as `#/start?area=color`.

- Board: `overview`
- Colours: `color`
- Type: `type`
- Logos: `logos`
- Tokens: `tokens`
- Files: `catalogue`
- Sound: `sound`
- Writing: `voice`
- Rules: `usage`
- Skills: `skills`

The keys are permanent, and an unknown key opens the Board. `#/start?source=` opens one source in **Add from…**: `file`, `pdf`, `image`, `font`, `url` or `page`.
:::

::: details The Board, the bar and starter items
- **Board** shows the number of colours, fonts, logos, tokens and files, each with a link to its room.
- **Name.** Edit the name in the bar. Enter saves and Escape cancels. The name is also the name of the exported file.
- **Make it yours** is in the bar while you use a design system that came with the app. The menu has **Find a look**, **Add from…** and **Pick a colour**.
- **Starter** marks a value that came with the app and that nobody chose. Starter values do not count as your colours.
- **Keyboard.** Tab reaches the rooms once. The arrow keys, Home and End move between them.
- **Phone.** The rooms are along the bottom of the screen, and **Add from…** is in **More**.
:::

<!--i:eti-layers-->
## Manage your design systems

Open **Settings → Preferences → Design systems** to switch, add or remove one. One design system is active at a time on a device.

| Design system | What you can do |
|---|---|
| Your own | Change anything. |
| Supplied, such as Lolly Demo | Edit a copy. The original stays in the list. |
| **Managed** by an instance or the app | Use and download. To make changes, press **Make an editable copy**. |

::: details Copies, resets and where a system comes from
- **A copy** has the original's name with "copy" added. **Reset to original** discards the changes in the copy and returns you to the original. Export the copy first to keep the changes. Saved work and uploads stay.
- **The blank starter** has no copy. Your first change starts a design system of your own, and Lolly asks for its name.
- **Catalogue source** shows who supplies a system, its tokens asset and its version or checksum. The label reads **Came with this app** or **From this instance**.
- **A build with one fixed brand** opens on **This brand is set**, with the tokens and rules to read.
- [Lolly Demo in use](/info/lolly-demo-in-use.html#switch-to-your-own) shows what your own system replaces.
:::

::: details Removing a design system
Choose **Remove** from the system's menu. The dialog shows which system will be active next. Saved work, uploads and files used by another system stay.

Removing a supplied system only hides the system. **Bring back** shows it again. Removing a copy does not remove the original. Removing a system from an instance ends only that copy's connection.
:::

::: details Changing a design system a server supplies
An administrator changes a system on the server. If your Lolly Work role has `brand.edit`, a managed system also offers **Edit for** that instance, and **Send to** in **Versions** sends the changes back. Colours, colourways, colour roles and the brand page address are sent. [Edit this instance from the studio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) has the steps.

Operators can read [Removing a catalogue design system](/info/configuration.html#removing-a-catalogue-design-system) and [Supplied and local design systems](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Where to go next

- [Colourways](/info/colourways.html): several lead colours in one design system.
- [Brand architectures](/info/brand-architectures.html): divisions, products and clients.
- [Brand pages](/info/brand-page.html): a press kit at one address.
- [Design Tokens](/info/design-tokens.html): the file format.
