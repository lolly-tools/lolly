# Brand architectures

Brand architecture is how an organisation arranges its brands, from one name on everything to brands that stand alone. Find yours, then set up Lolly to match.

::: figure brand-architectures-spectrum
Choose a column to go to its section
:::

<!--i:eti-help-->
## Which arrangement are you?

Start from the job in front of you. Most organisations match more than one line.

| Your brands | Arrangement | In Lolly |
| --- | --- | --- |
| One name on everything | [Monolithic](#monolithic) | One design system, with a colourway for each division |
| One name above several products | [Expanded](#expanded) | One design system, with a colourway and a logo identity for each product |
| One brand whose lead colour changes from piece to piece | [Rotating lead colour](#rotating-lead-colour) | One design system with several colourways |
| A parent whose businesses, faculties or branches show its name | [Driven](#driven) | One design system, or a linked copy for each business |
| A brand that shows "by" the parent for a while | [Appended](#appended) | A design system for the brand, with a lockup of both marks |
| Brands with their own marks that share type, grid and motion | [Apparent](#apparent) | A linked copy for each brand |
| Brands that stand alone | [Shadow](#shadow) or [Discrete](#discrete) | A design system for each brand |
| A sponsor, a reseller or a joint campaign | [Co-branding](#co-branding) | One design system, with the partner's logo as artwork |
| Work for several clients | [White label](#white-label) | A design system for each client |
| A holiday look, a launch or a yearly event | [Seasons and campaigns](#seasons-and-campaigns) | A colourway, or a campaign with dates |

If someone sent you their brand, see [Work in a brand you were given](/info/partners.html#work-in-a-brand-you-were-given).

<!--i:eti-palette-->
## A colourway, a logo identity, or a design system of its own

Choose the smallest block that covers the difference.

1. **Only the colour differs.** Add a **colourway**.
2. **The colour and the logo differ.** Add a **colourway** and a **logo identity**.
3. **The files, tools, rules or written standards differ.** Make a **design system** of its own.

A brand can move down this list later. You copy its material into the new design system yourself.

::: details The building blocks
| Block | What it is | Where |
| --- | --- | --- |
| **Design system** | Colours, type, logos and rules. Every tool and export uses the active one. | [Lolly Design System Setup](/info/brand-studio.html) |
| **Colourway** | A lead colour, the colour that sits on the lead and a partner colour. | **Colours** room, under **Colour roles** ([Colourways](/info/colourways.html)) |
| **Logo identity** | A second named set of logos. The main set is "Your logo". | **Logos** room, **+ Add another logo** |
| **Custom mark** | A crest, a lockup or a partner's logo, with a name you choose. | **Logos** room, **Custom marks** |
| **Reusable tool** | A finished layout with the inputs you allow. | **Share with rules** in Lolly Design ([Share a design with rules](/info/create-a-tool.html)) |

- **Looks** are light and dark. A tool's **Design system** section switches between them.
- **House rules** are approved colour pairings, type for each role and other checks. The **Rules** room lists them, and `lolly check` checks a saved Lolly Design document ([Rules](/info/brand-studio.html#rules)).
- **Brand skills** are written standards for people and AI agents, in the **Skills** room. Lolly does not check them. Colourways share the skills of their design system ([Brand skills](/info/brand-skills.html)).
- **Versions** are named copies that never change. A link can pin one with `designv` ([Versions](/info/brand-studio.html#versions)).
- **Theme groups** such as `campaign`, `brand` or `expression` are set in the token file and chosen in a tool's **Design system** section ([What a theme group means](/info/design-tokens.html#what-a-theme-group-means)).
- **Several design systems** can be on one device. Each one moves to another device as a single file ([Move a brand between devices](/info/brand-studio.html#move-a-brand-between-devices)).
:::

<!--i:eti-stamp-->
## Unify: one brand, many parts

### Monolithic

One name goes on everything. A descriptor, and sometimes a colour, shows the division.

::: figure brand-architectures-monolithic
FedEx, GE, Intel and Apple
:::

1. Make **one design system** in [Lolly Design System Setup](/info/brand-studio.html).
2. Give each division a **colourway**. In the **Colours** room, open **Colour roles** and press **+ Add** in the **Colourways** row.
3. Each person takes their division's colourway in **Settings → Appearance**. Their app and new pieces start in that colour.
4. Write each descriptor as text in the template, or add a finished lockup as a **custom mark**.

::: details Set a division's colourway for a team
**Not yet:** an organisation cannot set a division's colourway for the people in the division. **Until then:** tell each division which colourway to choose. [Sync](/info/sync.html) copies each person's choice to their other devices.

For one piece in another colour, choose that colourway's dot in the tool's **Design system** section. The exported file records the colourway while the **Design system** card is ticked ([The design-system record](/info/exporting.html#the-design-system-record)).
:::

### Expanded

The parent's name stays above each product, and each product adds a mark and a colour.

::: figure brand-architectures-expanded
Atlassian, Adobe and Google
:::

1. Keep **one design system**, with a **colourway** for each product.
2. In the **Logos** room, press **+ Add another logo** for each product and fill its slots.
3. Add each finished lockup of parent and product as a **custom mark**.
4. Each product team takes its colourway in **Settings → Appearance**.

::: details Link a product's logo to its colourway
Tools draw the main logo set, so place a product's logo by hand or link the logo to a colourway.

**Not yet:** the app has no control for choosing which logo identity a colourway uses. **Until then:** set the logo alias in the [colourway's token set](/info/colourways.html).
:::

### Rotating lead colour

The logo, type and layout stay fixed. The lead colour changes from piece to piece.

::: try look-morning look-beach look-midnight
:::

1. Make **one design system**, with a **colourway** for each lead colour in light and dark.
2. Press **Make default** on one colourway. A piece with no choice uses the default.
3. For a series, set each row's colourway in a [Lolly Batch](/info/batch.html#colourways-and-themes-per-row) CSV.

::: details Colourways in a series, a chart or a terminal
**Not yet:** no series, batch or copy flow picks colourways by a rule, and the batch grid has no control for a row's colourway. **Until then:** write each row's colourway in the CSV's `_themes` column, such as `{"colourway":"beach"}`. A script can use the engine's own rules ([Rules for a series](/info/colourways.html#rules-for-a-series)).

- `lolly run` with `--themes=Spearmint,Beach --output=post.png` writes `post-Spearmint.png` and `post-Beach.png` ([One document, every theme](/info/cli-decks.html#one-document-every-theme)).
- Lolly Chart, Mesh Gradient and Audiogram draw on every lead colour. Template authors use `--brand-lead-1` onwards ([Design system colours in templates](/info/tool-rendering.html#design-system-colours-in-templates-and-styles)).
- [Lolly Verify](/#/verify) shows the colourway that a file records.
:::

<!--i:eti-building-->
## Subset: a parent with tailored businesses

### Driven

The parent's name leads, and each business tailors its own material. This can suit a university with faculties, a federation of charities or a membership body with branches.

::: figure brand-architectures-driven
Tata, Virgin and Mitsubishi
:::

1. When only the name differs, use **one design system** and write the name as text, or add each lockup as a **custom mark**.
2. When a business needs its own material, open **Settings → Preferences → Design systems**. In the parent's **More actions** menu, choose **Make a linked copy**, then **Everything**.
3. Add the business's logos and colours to the copy.
4. When the parent changes, press **Take changes** on the copy. Values the business changed stay as they are.

::: details Share a parent design system between devices
**Not yet:** the link works between design systems on one device, or from a file a terminal can read. A parent kept on someone else's device does not reach the businesses by itself. **Until then:** send each business the new **Tokens (.json)** file from the **More** menu in Lolly Design System Setup. The business opens **Tokens → Inspect every token (advanced) → Review an upstream update**, adds the earlier file and the new one, and applies the changes ([Review a change](/info/token-workflows.html#review-a-change)).

- **Stop following** ends a link and keeps every value.
- For a copy with no link, **Export** the parent's design system. The business opens the file with **Add from…** and renames the copy.
- In a terminal, `lolly system link <parent>` makes a linked copy. `lolly system update` lists the changes, and `--apply` takes them.
- An organisation that runs its own Lolly can supply the parent's design system to everyone, and each business's beside the parent's ([Configuration](/info/configuration.html#supplied-and-local-design-systems)).
:::

<!--i:eti-award-->
## Endorse: the parent stands behind a brand of its own

### Appended

A brand keeps its own mark and adds the parent's name, often for a set time after an acquisition.

::: figure brand-architectures-appended
Broadcom and Meta
:::

1. Make a **design system** for the brand.
2. Arrange both marks in a Lolly Design lockup layout, or add a finished lockup as a **custom mark**.
3. **Publish a version** with the period in its name, such as *Ferro by Halcyon, 2026 to 2027*.
4. When the endorsement ends, replace the mark and publish a new version.

::: details Check each piece for the parent's mark
Add the parent to `relations` in the token file, with its marks, the backgrounds they may sit on, an acknowledgement line and a placement. A `required-line` rule with `relation` and `markRequired: true` makes `lolly check` report a missing mark or a wrong background ([Design tokens](/info/design-tokens.html)).

**Not yet:** a brand relation has no endorsement end date. **Until then:** use the version's name for the period, and publish a replacement when the term ends.

A file records the published version that drew the piece, and *Recreate with these settings* in [Lolly Verify](/#/verify) opens the same version. Lolly never adds `designv` to a share link ([Reserved URL parameters](/info/url-parameters.html#design-system-language-and-emoji)).
:::

### Apparent

Each brand has its own mark and colours, with the same type, grid and motion. This works when most of the audience already knows the parent.

::: figure brand-architectures-apparent
Microsoft and Sony
:::

1. Make the shared start once: type, spacing, corners and motion.
2. For each brand, choose **Make a linked copy**, then **Type, spacing and motion**.
3. Give each copy its own marks and colours.
4. When the shared start changes, press **Take changes** on each copy.

::: details Update brands on other devices
**Not yet:** a shared start on someone else's device does not reach the brands by itself. **Until then:** each brand uses **Review an upstream update** with the earlier file and the new one, as in [Driven](#driven).

In a terminal, `lolly system link <start> --follow=foundations` makes the same kind of copy.
:::

<!--i:eti-unlink-->
## Detach: brands that stand alone

### Shadow

The brands have one owner, and each has its own identity.

::: figure brand-architectures-shadow
Volkswagen Group, and the luxury brands of Honda and Nissan
:::

1. Make a **design system** for each brand. Lolly keeps their tokens, fonts, logos and versions apart.
2. Name each design system after its brand.
3. To record the owner, add an id, a label and a role to `relations` in the token file ([Design tokens](/info/design-tokens.html)).

### Discrete

The brands have no visible relationship, and the same people may work on several.

::: figure brand-architectures-discrete
Unilever and Procter & Gamble
:::

1. Press **Make a new one** in **Settings → Preferences → Design systems** for each brand, or open each brand's file.
2. Switch before each job. The choice applies to every open tab.
3. To work on two brands side by side in a browser, open a second tab and tick **Only in this tab** in the design system menu.
4. Give each brand's work its own folder in **Projects**.

::: details Open a saved piece in the right brand
If another design system is active, a notice above the piece has two buttons: **Use (name) in this tab**, and one that switches every tab.

**Not yet:** a piece does not open in its own design system without a press of the button, and a workspace cannot supply a different design system to different groups of people. **Until then:** press the button in the notice, and give each brand that needs a workspace its own.

- **Only in this tab** lasts through a reload, until you clear the tick or close the tab.
- A link with `ds=` switches the whole device. A design system from a Lolly Work instance applies to every tab.
- In a terminal, `lolly system use <id>` switches the design system, and `--file=<tokens.json>` sets one for a single Lolly Design run ([Which design system a command uses](/info/cli-decks.html#which-design-system-a-command-uses)).
:::

<!--i:eti-link-->
## Across the groups

### Co-branding

A sponsor's or partner's mark goes on your piece. The **lead brand** is the brand whose design system draws the piece.

1. Make the piece in the lead brand's design system.
2. Put the partner's logo in **Assets**, then choose the logo in the tool's image field. For a partner you work with often, add a **custom mark**.
3. For a wall of sponsors, use [Lolly Logo Wall](/#/tool/logo-wall).

[Working with partners](/info/partners.html) has the steps for both sides. When partners make pieces themselves on your Lolly Work, [run a partner programme](/info/manage/run-a-partner-programme.html).

::: details Partner kits and lockups
A partner kit is a file with a partner's logos, colours and rules for clear space, minimum size and allowed treatments. In a Lolly Work [partner programme](/info/manage/partner-programmes.html#partner-kits), a company's new work starts with its kit, and Lolly Design marks a logo that breaks the rules. In a terminal, `lolly check --kit=<file>` checks a Lolly Design document ([Check the recreation](/info/cli-decks.html#check-the-recreation)).

A `lockup` layout in Lolly Design keeps two marks, their divider and their clear space in proportion at any size.
:::

### White label

You remake one set of assets for each client, and no client may see another client's name or mark.

1. Make a **design system** for each client, and switch for each job as in [Discrete](#discrete).
2. Add each client's logos and fonts in the **Logos** and **Type** rooms. A file in **Assets** is offered in every client's work.
3. Give each client's work its own folder in **Projects**.
4. Send the client their design-system file, or a tool made with [Share with rules](/info/create-a-tool.html).
5. Untick the export panel's **Design system** card when a file must not record the client's name.

::: details Keep clients fully apart
**Not yet:** nothing keeps one client's material out of another client's work automatically. Lolly runs on your device, so the missing piece is a guardrail against mixing material, not access control: anyone at the device can switch. **Until then:** give each client a browser profile of its own, or a separate user account on the computer for the desktop app. Each has its own design systems, uploads and saved work.

Batch and folder exports have no **Design system** card, and their files do not record the name.
:::

### Seasons and campaigns

A holiday look, a launch or a conference theme sits over the brand for a set time.

1. When only the lead colour changes, add a **colourway**, such as *Winter*.
2. When more changes, add a theme group of kind `campaign` to the token file, with dates on each option ([the format](/info/design-tokens.html#what-a-theme-group-means)). Use **Add from…** to bring the file in.
3. Choose the season in each tool's **Design system** section.
4. Publish a **version** as a record, and a [brand page](/info/brand-page.html) to show each colourway.

::: details Start and end a season on a date
**Not yet:** nothing applies the window to new work or schedules a campaign. **Until then:** people take the season's colourway in **Settings → Appearance** when the season starts, and choose their usual one when the season ends.
:::

::: details Programmes and products with their own marks
List each one in `$extensions["com.suse.lolly"].members` in the token file, with its colourway, marks, line and state (`current`, `planned` or `retired`). Choose a piece's member in the tool's **Design system** section, or with `--member=<id>` in a terminal, and its colourway follows. An image set to `?member=auto` uses the member's mark.

**Rules** lists the members, and **Projects** shows a badge on each saved piece. `lolly run logo-wall --logos-from=members` makes a strip of the marks.
:::

<!--i:eti-tag-->
## Product architecture

Product architecture is how an organisation builds its product names, from up to four parts in a fixed order.

::: figure brand-architectures-name-builder
A product name, part by part
:::

- **Company** is the masterbrand.
- **Domain** is the area of business, such as Freight.
- **Descriptor** is the product, such as Tracker, with an optional version or edition.
- **Context** makes a variant: **for** a purpose, **with** a feature or **on** a platform.

In Lolly, put the company logo in the design system and write the rest of the name as text in the template. When a product line may move to another owner, give the line a design system of its own.

::: details Descriptive or invented product names
A descriptive word, such as Tracker or SQL Server, shows a buyer what the product does. An invented word, such as Ondaro or DualSense, is easier to register as a trademark and can move with the product to a new owner.

::: figure brand-architectures-portable-name
ThinkPad moved from IBM to Lenovo in 2005
:::
:::

::: details About the logos
The logos on this page are trademarks of their owners. They appear only to show how real organisations arrange their brands, and none of the owners is connected with Lolly. A product name beside a mark is set in this page's type rather than the owner's. The drawings come from [Simple Icons](https://simpleicons.org) and [gilbarbara/logos](https://github.com/gilbarbara/logos), both CC0, and from public-domain files on [Wikimedia Commons](https://commons.wikimedia.org). Each figure's source lists the file behind every logo.
:::

<!--i:eti-map-pin-->
## Where to go next

- [Working with partners](/info/partners.html)
- [Colourways](/info/colourways.html)
- [Lolly Design System Setup](/info/brand-studio.html)
