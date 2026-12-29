# Design Tokens

A design token is one named brand value, such as a colour, a radius or a typeface, kept in one place. Change the token once and every tool that uses the token follows: the colour in a render, the swatch in the colour picker and the value you hand to Penpot all come from the same entry.

![One colour token feeds a tool's render, the swatches in the colour picker and a Penpot export, so a single edit reaches all three.](/info/diagrams/concepts/token-three-places.svg)

Lolly stores tokens in the [W3C Design Tokens (DTCG)](https://www.designtokens.org/TR/drafts/format/) format, which [Penpot imports and exports](https://help.penpot.app/user-guide/design-systems/design-tokens/). Lolly keeps a Penpot or Tokens Studio file whole. It reads the file's colours, links, sets and themes, but it does not work out token maths such as `{scale.base}*1.5`, and a value reaches the tools only under a name Lolly reads, such as `color.semantic.primary` or `font.brand`. A token file carries the brand's values. A finished Figma or Penpot file comes in through Lolly Design's [Import a design](/info/design-import.html) instead.

Lolly also reads other tools' spellings and simple maths ([Files from other token tools](#files-from-other-token-tools)).

::: note Three meanings of "token" in Lolly
- **Design token (W3C DTCG):** a named brand value such as `{color.semantic.text}` stored in `tokens.json` (this page).
- **Service token (`lwt_...`):** a scoped bearer credential minted in Lolly Work for headless automation and partner agents on `/api/v1/mcp` ([Partners' agents](/info/manage/partner-agents.html)).
- **LLM context/output token:** the words and markup billed by an AI model when you send prompts or ask a model to hand-code coordinates.
:::

<!--i:eti-package-->

## Files from other token tools

Reading a file does not replace its stored source with resolved values. Lolly reads DTCG `$value` and `$type`, older `value` with `type`, and flat JSON lists of `{ name, value, type }`. Flat names use dots or slashes for their path. Duplicate or overlapping paths are refused. A leaf with `value` and no `type` is read only when no node anywhere in the file uses `$value`. Recognisable colour values supply their colour type. In a mixed file, an older `value` leaf still needs a string `type`.

Tokens Studio spellings are read as follows:

| Name in the file | What Lolly reads it as |
| --- | --- |
| `fontFamilies` | `fontFamily` |
| `fontWeights` | `fontWeight` |
| `fontSizes` | `dimension` |
| `lineHeights` | `number` |
| `letterSpacing` | `dimension` |
| `borderRadius` | `dimension` |
| `spacing` | `dimension` |
| `sizing` | `dimension` |
| `paragraphSpacing` | `dimension` |
| `borderWidth` | `dimension` |
| `opacity` | `number` |
| `boxShadow` | `shadow` |
| Typography field `fontFamilies` | `fontFamily` |
| Typography field `fontWeights` | `fontWeight` |
| Typography field `fontSizes` | `fontSize` |
| Typography field `lineHeights` | `lineHeight` |
| Shadow field `x` | `offsetX` |
| Shadow field `y` | `offsetY` |
| Shadow `type: "innerShadow"` | `inset: true` |
| Shadow `type: "dropShadow"` | `inset: false` |

Other type and composite key spellings stay uninterpreted. Other array shapes, CSS files, ASE and YAML are not token JSON imports.

A string typed as `number`, `dimension` or `fontWeight` is read as maths when it holds an operator. An untyped value is read as maths only when it holds an alias and an operator, as in `{space.base} * 2`, with only numbers, spaces, supported units and arithmetic punctuation outside the braces. A date, a range or a ratio without a type stays text.

Expressions support decimals, unitless numbers, `px`, `rem`, `em`, `%`, `+`, `-`, `*`, `/`, parentheses and `{alias}` operands. Addition and subtraction require matching units. Multiplication needs a unitless operand. Division accepts a unitless divisor or cancels matching units. No conversion between units is guessed. Colours are not maths.

The arithmetic reader has these limits:

- 4096 characters per expression.
- 32 nested parentheses or signs across alias expansion.
- 128 operands including expanded aliases.
- 32 alias links.

Cycles, division by zero and non-finite results stay unresolved. Functions and powers are not supported. `lolly system import` and `lolly system inspect --file=tokens.json` report the counts and reasons. Inspection writes JSON to standard output and sentences to standard error. Import writes sentences to standard output unless `--json` is set. With `--json`, import writes one JSON document to standard output and sentences to standard error. Import needs at least one readable colour before anything is written.

## Where your tokens come from

**Lolly Design System Setup** (`#/start`) is where you make and edit tokens. Its Colours, Type and Tokens rooms write colour, typography and dimension tokens (radius, spacing, sizing, stroke, opacity, rotation and shadows). Its import reads W3C DTCG, Tokens Studio and Penpot files. You can also hydrate a pack from a token file with [`ingest:brand`](/info/configuration.html#brand-packs).

![The Tokens room on a fresh system - a card with the ways to start, the shape and spacing sliders, More tokens and the two advanced folds](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtokens&system=new-design-system&width=1440&height=900&dpi=192&waitMs=1600&css=.start-head%7Bdisplay%3Anone%7D&cropSelector=.be-tokens&format=svg&walker=1&dark=1&filename=bs-token-editor)

Each brand pack ships its design system as a `tokens` asset in its catalog. The active content profile decides which pack is in use:

- **Lolly Demo** (`lolly/tokens/demo`) is the design system lolly.tools opens with. Its catalog also offers **Lolly Starter** through the index's `companionDesignSystems` field.
- **Lolly Starter** (`lolly/tokens/brand`) is the blank brand's design system.
- **Your own pack**, built by `ingest:brand`, uses `<brand>/tokens/brand`.

A pack's design system is the asset its index's `brandTokens` field points at, or its only tokens asset when the field is absent. The asset is `core` tier, so it is always available offline. `pnpm run validate:catalog` validates it against [`schemas/tokens.schema.json`](../schemas/tokens.schema.json). It is versioned and checksummed like any asset.

Tokens you make or import live on your device, travel as the `tokens.json` part of a `LollyBrand` pack and go into the full data backup as a user asset ([Data transfer](/info/data-transfer.html)). A device can hold several design systems. A link can name one with `ds` ([Reserved URL parameters](/info/url-parameters.html#design-system-language-and-emoji)). [Brand architectures](/info/brand-architectures.html) shows how several brands can share a system or keep their own.

The corner radius is the simplest dimension token. One slider writes one `shape.radius` value. The app chrome, the panels and every tool that opts in follow that value.

![The Rounded corners control in the Tokens room - a live preview square, a slider and the value it writes, all standing for a single dimension token](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtokens&width=1440&height=900&dpi=192&waitMs=1800&css=.tk-dial%7Bpadding%3A14px%2016px%7D&walker=1&format=svg&cropSelector=.tk-dial%3Ahas%28%5Bdata-be-radius-slider%5D%29&dark=1&filename=at2-token-radius-dimension)

<!--i:eti-code-->
## The format (a DTCG profile)

A token document is DTCG JSON. A **token** is an object with `$value` (required) and `$type`. **Groups** are objects without `$value`. They pass their `$type` down to the tokens inside. One token refers to another with a curly-brace alias, `{dotted.path}`.

```json
{
  "color": {
    "$type": "color",
    "brand": {
      "spearmint": {
        "$value": "#033633",
        "$description": "Spearmint",
        "$extensions": { "com.suse.lolly": {
          "cmyk": [100, 31, 59, 79],
          "spot": { "name": "H190_L020_C020", "book": "freieFarbe HLC Colour Atlas XL" } } }
      }
    },
    "semantic": {
      "primary": { "$value": "{color.brand.spearmint}" }
    }
  }
}
```

Two choices keep Lolly compatible with Penpot while serving print:

- **Colours: read every form, store perceptually, resolve to hex.** Lolly parses DTCG's newer colour object (`{colorSpace, components, alpha, hex}`) and every CSS Color 4 string: `#hex`, `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` and `color(<space> …)` across 14 colour spaces (`engine/src/css-color.ts`). That covers everything Penpot writes and more. For rendering, a value resolves to a hex string (`#rrggbb`, `#rrggbbaa` or `transparent`). A bare colour keyword comes back as written. Storage is a separate choice. A derived brand writes `oklch()` into `$value`, and a swatch's **Stored as** control can pin `lch` (the default), hex, `rgb()` or `hsl()` instead. Penpot reads all of these.
- **Print values ride in `$extensions`.** A colour's CMYK build (`cmyk`) and its named spot ink (`spot`, with a `name`, an optional `book` and an optional `finish`) live under the vendor key `com.suse.lolly`. A token may carry either, both or neither. Put a Pantone or other ink reference in `spot`, not in `$description`, because Lolly shows `$description` as the colour's name. DTCG reserves `$extensions` for this use, and Penpot passes the key through untouched. A colour stays right for print without breaking compatibility. The key uses DTCG's reverse-domain form. Token files already carry the key, so the key does not change.
- **A colour's other values ride there too.** Standards often give one colour more than one value: the guide's, the website's, the logo artwork's. `source` says where `$value` comes from, and `alternates` lists up to 16 others, each with a `value`, a `cmyk` build or a `spot` ink and its own `source`. Lolly paints only `$value`. `lolly check` reads a layer painted in an alternate as that colour and gives its source, for example `fill #2a495e is the “Website stylesheet” value of Navy`. A field Lolly cannot read is left out, and `lolly system inspect` lists it with its JSON pointer.

A **scale** is a brand role with `group: "scale"` whose token resources are its steps in order, such as `color.ramp.tide.1` to `color.ramp.tide.5`. `host.tokens.inspect()` returns each declared scale with its steps' values, and `nearestScaleStep` in the engine picks the declared step closest to a colour.

A design system states the rules for its own marks under `$extensions["com.suse.lolly"].marks`, one entry per logo identity (`default` for `asset.logo.<variant>`). Each entry takes a partner kit's three rules: `clearSpace` in mark heights, `minSize` in `px` or `mm`, and the `treatments` allowed. It can also list the `forms` that exist, each with any rule it changes (`"symbol": { "minSize": { "px": 24 } }`), and a `source` with `reference`, `locator` and `wording`. A treatment or form the lists leave out is not part of this brand. `lolly check` measures the marks a document draws against these rules, as it measures a partner's marks against a kit, and a finding is a review. The design brief gives the rules as `logos.marks`.

A `fontFamily` token holds one family or an array. An array is a stack in order of preference: `["Harbour Sans", "Arial"]` draws in Harbour Sans where that face is available and in Arial where it is not, and Lolly's own face ends every stack. The type roles are `font.brand`, `font.display`, `font.mono` and `font.italic`.

### Sets and themes

Top-level keys can be token **sets**. A `$themes` array selects and orders sets for each theme. Later sets override earlier ones, as in Tokens Studio. `$metadata.tokenSetOrder` fixes the order. A document with no `$themes` is one implicit set, and its paths keep their `color.brand.x` form.

Themes with the same `group` are one choice. A piece picks one option per group. [Colourways](/info/colourways.html) covers several lead colours in one design system.

### What a theme group means

A Tokens Studio `$themes` group is only a name. A design system can also say what the group's choice changes, so Lolly can treat light and dark differently from a choice of lead colour. The statement goes on each entry of the group, under the `com.suse.lolly` extension key:

```json
{ "name": "Beach", "group": "colourway", "selectedTokenSets": { "colourway/beach": "enabled" },
  "$extensions": { "com.suse.lolly": { "axis": { "kind": "colourway" } } } }
```

| Field | Describes | Meaning |
| --- | --- | --- |
| `kind` | the group | `mode` (light, dark and similar looks), `colourway` (which lead colour fills the primary role), or one of `expression`, `medium`, `contrast`, `density`, `campaign`, `brand` |
| `rotation` | the group | The rule `pickColourway` applies when given none: `canonical`, `cycle`, `by-key`, `shuffle` or `by-date` ([Rules for a series](/info/colourways.html#rules-for-a-series)) |
| `canonical` | one option | `true` on the option a piece uses when it chooses none. Without it, the first option is canonical |
| `window` | one option | `{ "from": "2026-12-01", "to": "2026-12-31" }`, inclusive ISO dates, read by `by-date` |

Every entry that states `kind` or `rotation` must agree. Lolly reports a disagreement and uses the first statement. A file whose theme entries cannot carry extensions can state the group facts once at the document root instead, as `"$extensions": { "com.suse.lolly": { "themeAxes": { "colourway": { "kind": "colourway", "canonical": "spearmint" } } } }`. An entry's own statement wins over the root.

Lolly gives behaviour to `mode` and `colourway` today. The other kinds are kept, shown and resolved as plain theme choices. A group with no kind, or with a kind this version does not know, also resolves as a plain theme choice. The inspector reports an unknown kind. `lolly system inspect --json` and `host.tokens.inspect()` list each group with its `kind` and canonical option. `host.tokens.themes()` gives each theme its `id` (when the file has one) and its group's `kind`.

### Motion tokens

A design system can define motion for Sequence: durations, curves and springs. Lolly reads three DTCG types and one extension:

| Token | `$value` | What Lolly does with it |
| --- | --- | --- |
| `duration` | `{ "value": 200, "unit": "ms" }`, or `"200ms"` / `"0.2s"` | Offered as a suggestion in length fields: a clip's **Enter (ms)** and **Exit (ms)**, and Choreograph's **Length** |
| `cubicBezier` | `[x1, y1, x2, y2]`, x between 0 and 1 | Listed as a curve a keyframe can follow |
| `transition` | `{ duration, delay, timingFunction }` | Its `timingFunction` is listed as a curve; its duration is shown beside the curve and never changes keyframe times |

DTCG has no spring type, so a spring is any token that carries `spring` under the `com.suse.lolly` extension key. Give the token a `transition` type with a curve close to the spring, so a tool that does not read springs still gets a sensible curve:

```json
{
  "motion": {
    "spring": {
      "bouncy": {
        "$type": "transition",
        "$value": { "duration": { "value": 700, "unit": "ms" }, "delay": { "value": 0, "unit": "ms" }, "timingFunction": [0.3, 1.3, 0.6, 1] },
        "$extensions": { "com.suse.lolly": { "spring": { "stiffness": 400, "damping": 20, "mass": 1 } } }
      }
    }
  }
}
```

`stiffness` is required. Give `damping`, or give `dampingRatio` (1 means no bounce) and Lolly works out the damping. `mass` is 1 when absent. Lolly Demo and Lolly Starter ship a small scale: `motion.duration.short`, `medium` and `long`; `motion.curve.standard`, `emphasised` and `exit`; and `motion.spring.gentle` and `bouncy`.

A keyframe follows a curve or spring by its token path, so the path must fit in a link: letters, digits and hyphens between dots, at most 64 characters. A token with any other path is left out of the list. [Animating](/info/animating.html#follow-the-design-system) covers following a token from the Keyframes popup.

<!--i:eti-sliders-->
## How tools use tokens

Tools reach tokens three ways:

- **Inputs, through the platform.** The colour field takes its swatches from `host.tokens.colors()` for the active theme, labelled and grouped by token. Choosing a token swatch stores a reference, not a frozen hex.
- **Hooks, through `host.tokens`.** A hook can read the token set, resolve a reference or list every colourway's lead with `family()`. Community tools that do this include Lolly Chart, Mesh Gradient, Filter and Wordmark. When the document's theme or colourway changes, the runtime runs `onInput` once with the id `__tokens`, so a hook that stored colours can read them again.
- **Templates and styles, through canvas variables.** The canvas carries the design system's semantic colours as CSS custom properties (`--brand-primary` and the rest), plus `--brand-lead-1` onwards when the design system has two or more colourways. [Templates and rendering](/info/tool-rendering.html#design-system-colours-in-templates-and-styles) lists them.

::: note The token tree does not reach a template yet
Handing the resolved token tree to a template's context, through the `extras` mechanism and opted into from the manifest, is not built yet.
:::

Fields other than colour link to tokens through each field's **Input actions** menu. See [Token workflows](/info/token-workflows.html#link-a-field-to-a-token).

### The value model: reference + cached value

When you pick a token-backed colour, the stored value is a reference plus the hex it last resolved to:

```json
{ "ref": "{color.brand.spearmint}", "value": "#033633" }
```

In the sidebar, a token-backed swatch shows its name instead of a hex code. A value typed in by hand shows the hex code.

![A colour control that shows a pink swatch and the token name Donut](/t/url-shot?url=%2F%23%2Ftool%2Fwordmark%3Ftext%3DLinked%26color%3D%257Bcolor.spectrum.donut%257D&width=1440&height=900&dpi=192&waitMs=2000&css=%23tool-canvas%7Bdisplay%3Anone%7D.input-row%3Ahas%28%5Bdata-color-field%3D%22color%22%5D%29%7Bpadding%3A14px%2060px%2022px%2018px%21important%7D&walker=1&format=svg&cropSelector=.input-row%3Ahas%28%5Bdata-color-field%3D%22color%22%5D%29&dark=1&drive=click%3A%23tool-inputs%20details%3Ahas%28%5Bdata-color-field%3D%22color%22%5D%29%20%3E%20summary%3Bwait%3A800&filename=at2-token-linked-swatch)

The `ref` ties the value to the token. Editing the token or switching themes resolves the value again everywhere. The cached `value` is the fallback on a device that lacks the token. A plain colour string, from a custom pick or an older tool, passes through untouched.

- **On load,** each token-backed colour resolves again against the live token set and its cached hex is refreshed (`resolveTokenRefs` in [`runtime.ts`](../engine/src/runtime.ts), which mirrors how asset references resolve). `modelToValues` then hands the template a plain hex string, so templates and data exports never see an object.
- **Hooks** see the plain hex too (`modelForHooks` in [`inputs.ts`](../engine/src/inputs.ts)). The `{ ref, value }` shape never reaches a tool's `onInit` or `onInput`, so the common `(inputs.x || '').trim()` pattern keeps working.
- **In a link,** a token colour is written as its reference (`?bg={color.brand.spearmint}`), so a shared link resolves against the recipient's tokens ([`url-mode.ts`](../engine/src/url-mode.ts)). Parsing a `{path}` gives an unresolved token value that the runtime then resolves.
- **Editing past a token,** by typing a hex or dragging alpha, writes a plain string and unlinks the value.

The link behind the next picture holds no colour values. Its three colour parameters are token paths from Lolly Demo (`{color.spectrum.green-apple}`, `{color.spectrum.reef}` and `{color.spectrum.honey}`), resolved at render time against the brand on the device.

![A mesh gradient whose green, turquoise and gold all arrived as token references in the link rather than as hex values](/t/url-shot?url=%2F%23%2Ftool%2Fgradient%3Fcount%3D3%26color1%3D%257Bcolor.spectrum.green-apple%257D%26color2%3D%257Bcolor.spectrum.reef%257D%26color3%3D%257Bcolor.spectrum.honey%257D%26full&width=880&height=560&dpi=96&waitMs=2400&walker=1&format=svg&dark=1&filename=at2-token-refs-in-url)

<!--i:eti-repeat-->
### How tools start, and the sizes a brand uses

Three records sit beside the tokens, under `$extensions["com.suse.lolly"]`. All of them travel with the token file.

**`toolDefaults`** says how tools open on this design system. `all` sets an input every tool shares, such as `ground`. `tools.<id>` sets any input that one tool declares, and wins over `all`.

```json
"toolDefaults": {
  "schemaVersion": 1,
  "all": { "ground": "surface" },
  "tools": { "stationery": { "ground": "ink" } }
}
```

A value a tool's input does not take is refused with its path, and the rest apply. Saved work opens as saved, and a value typed or carried in a link wins.

**`sizeSets`** lists the sizes the brand uses, in order. A size has an id, a label, a width, a height, a unit and a resolution, or is only the id of a size Lolly already knows.

```json
"sizeSets": [
  { "id": "notice", "label": "Notice", "sizes": [
    { "id": "door-card", "label": "Door card", "width": 148, "height": 210, "unit": "mm", "dpi": 300 },
    { "id": "social-square" }
  ] }
]
```

**`voice`** says how the brand writes. Every part is optional.

```json
"voice": {
  "terms": [{ "use": "sign in", "instead": ["login", "log in"], "reason": "Matches the product" }],
  "avoid": [{ "text": "utilise", "replace": "use" }, { "text": "synergy" }],
  "names": ["openSUSE"],
  "maxSentenceWords": 25,
  "examples": ["Say what changed, then why."]
}
```

- `terms` pairs a preferred term with the words it replaces.
- `avoid` lists a word to leave out, with an optional replacement.
- `names` fixes the capitals of a name. Leave out a name that is also an everyday word.
- `maxSentenceWords` is a number from 5 to 100.
- `examples` are for people and agents to read. Lolly checks nothing against them.

Only whole words match, and links, email addresses, code and personal fields are skipped. The results are suggestions: they never stop an export or change one. A token file, a `.lolly` file and a published brand page all include the voice with its reasons, so write nothing in the voice that is not for the people who receive those files. If one row cannot be read, Lolly ignores the voice and says which row is wrong.

From a terminal, `lolly run logo-wall --sizes=notice --output=wall.svg` writes one file a size, named `wall-door-card.svg` and `wall-social-square.svg`.

In the app, the export panel offers the same sizes under **Sizes**, a group for each set. Choosing one fills the width, height, unit and DPI fields, and in Lolly Design the active artboard takes the size.

**Not yet:** the app sets one tool default, the colour treatment, with **Tools start on** in the Colours room. No control sets the others, or writes a size set. **Until then:** write those in the token file.

A Lolly Design document that carries a `$responsive` record lays itself out for each size in the set, and a size the template does not serve is refused with the reason ([One template, any size](/info/cli-decks.html#one-template-any-size)). A document without the record needs an artboard of each size asked for.

**`members`** lists the programmes, products, ranges, projects, distributions, events or campaigns that belong to the brand (up to 256 entries, 8 marks each, 200-character lines). Each entry joins a member's id, label, free-text `kind`, `state` (`current`, `planned` or `retired`), theme `selection`, `marks` by ground, `line`, `fields` and optional `communications`.

```json
"members": [
  {
    "id": "uplift",
    "label": "Uplift",
    "kind": "programme",
    "state": "current",
    "line": "Put AI to work in your business",
    "selection": { "colourway": "uplift" },
    "marks": { "light": "harbour/uplift/mark", "dark": "harbour/uplift/mark-reverse" }
  }
]
```

**`relations`** lists parent, endorser, funder and partner brands (up to 32 entries, 8 marks each, 200-character lines). Each mark declares the `grounds` where that mark is permitted, using `light`, `dark`, `photo` or six-digit hex colours (`#rrggbb`).

```json
"relations": [
  {
    "id": "shire-council",
    "label": "Harbour Shire Council",
    "role": "parent",
    "marks": [
      { "asset": "harbour/council/colour", "grounds": ["#ffffff", "#000000"] },
      { "asset": "harbour/council/white", "grounds": ["dark", "photo"] }
    ],
    "line": "An initiative of",
    "place": "after-line",
    "communications": ["*"]
  }
]
```

## Round-trip with Penpot

::: timeline
- <!--i:palette--> **Export from Lolly.** In Lolly Design System Setup, open the Tokens room. In its format menu, choose **Design tokens (JSON)** and press **Download**. Faces you chose in the Type room (Primary, Headings, Code, Italic) travel in the same file as font tokens. Roles left on the platform default stay out of the file.
- <!--i:upload--> **Import into Penpot.** Open a Penpot file, switch to the Tokens panel in the left sidebar and import the JSON. Your sets appear in the panel.
- <!--i:pentool--> **Apply them.** Apply the colours and fonts to shapes and text from Penpot's Tokens panel.
- <!--i:convert--> **Bring them back.** Import a Penpot single file, ZIP or multi-file export (`$themes.json`, `$metadata.json` and one file per set) in Lolly Design System Setup or with `ingest:brand`.
:::

![The Tokens room's download tools: the format menu, Download, Copy CSS and Add from…, which carry the same colours back out as DTCG JSON](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtokens&width=1440&height=900&dpi=192&waitMs=1800&cropSelector=.tk-head&format=svg&walker=1&dark=1&filename=bs-palette-download)

CMYK builds and spot inks survive Lolly-to-Lolly round trips through `$extensions`. Penpot ignores both, as the standard intends. Two more paths go beyond the token file. Once Penpot is connected under **Settings → Connected services**, Lolly can send a finished render into a Penpot project as an image. The Lolly bridge plugin for Penpot, installed by URL from a Lolly instance, can place a working Lolly session on the Penpot canvas as editable shapes.

<!--i:eti-file-->
## DESIGN.md

[DESIGN.md](https://github.com/google-labs-code/design.md) describes a visual identity to coding agents with YAML tokens and a Markdown body. Lolly targets its current version, `alpha`.

**In.** `lolly system import DESIGN.md` reads the tokens into a new design system and keeps the file beside the system. `--dry-run` reads the file and changes nothing. Colours, type families, sizes, radii and spacing map to tokens. The format's component entries have no token form in Lolly and stay out of the tokens. The reader refuses a file it cannot read, such as one with anchors, a repeated key or no tokens. It reports a single value it cannot read and leaves that value out. Prose stays text, and nothing in the file is acted on.

**Out.** A [brand page](/info/brand-page.html) holds one `DESIGN.md` per colourway and mode, because the format has no theme or mode of its own. Named colours sit in a table in the body.

A design system that declares [colour roles](/info/colourways.html) adds its own words: each role's name, what it is for and what Lolly reads it as, in the format's bullet form under **Colors**. A subsection, **Colour roles**, adds a table of both looks and a fenced `json` block with the same facts. The tokens above the block stay complete, so a reader that does not know the block loses nothing it asked for. When Lolly reads the file back, the block restores the roles.

<!--i:eti-tag-->
## Colour roles in other formats

A design system can name its colours in its own words, with a role per word. Each format below has room for a different amount of those words. A design system with no declared roles writes exactly the bytes it wrote before, on every route.

| Format | What comes back from a round trip | What does not, and why |
|---|---|---|
| **DTCG and Tokens Studio JSON** | Everything: roles, names, descriptions, brand order, what each role fills, and every value in every colourway and look. | Nothing. The record travels in the file's `$extensions`. |
| **`DESIGN.md`** | Role names, descriptions, brand order and what each role fills. Both looks of the file's colourway, which values follow another look, and which on-colours Lolly worked out. | Other colourways, because the format holds one per file: a brand page keeps one file for each. A link to a named colour comes back as its value, and the named colours themselves stay in the prose, since a token no component uses counts as a mistake to the format's linter. A role that is not a colour, a binding to one tool's own field, a house rule's structure and the mark on a copied value have no place in the block. |
| **Penpot (`.penpot`)** | Names, values, links, sets and themes. Each role's name, description and place in the brand's order sit in the description of its `color.semantic.<id>` token, and any description the token already had stays on the lines after. Lolly takes the role's words back out on import, on every route, and what each role fills comes back from the links. | A role that is not a colour, a binding to one tool's own field, house rules, the mark on a copied value and CMYK anchors, because Penpot's token keeps a value, a type and a description and nothing else. A colourway group's kind comes back from its name, `colourway`, so a group renamed in Penpot stays a plain theme group. |
| **Penpot's Tokens panel** | Names, values, links, sets and themes, when you import Lolly's JSON there. | The role record sits at the top of the JSON, and Penpot's panel has no place for that record. Use a `.penpot` file to carry a role's words. |
| **PowerPoint (`.pptx`)** | The brand's order: the theme's six accents read the roles in that order, for the colourway the deck is drawn in. | Names and descriptions, because a theme has slots and no words. A role that fills the background, text, quiet text or hairlines takes that slot instead of an accent, and a seventh role has no accent to fill. |

The words are someone's text in every format. A name or description that speaks about permissions or running code stays out, and everything else is drawn as plain text.

<!--i:eti-palette-->
## Theme the app itself

Your design system can also style Lolly's own interface in two ways: `lolly.ui.*` roles that hold one value in every theme, and a `color.chrome` group that sets the app's surfaces separately for light and dark.

### Lolly UI tokens

Lolly carries a small application UI system, so menus, fields, panels and editor chrome stay consistent when a brand has no full component library. The system travels under a reserved namespace:

```text
lolly.foundation.*  # Lolly's compatible base scale
lolly.ui.*          # stable application roles a design system may override
brand.*             # your identity tokens
```

The Tokens room's **App appearance (advanced)** fold lists the Lolly roles. Each reads *Lolly default* until you save your own value, then *Your value*. The defaults affect the app and the Penpot UI-library export. Opening a brand document does not write them into the document. Saving one value adds only that `lolly.ui.*` leaf, and Reset removes the leaf.

The supported roles are few: text, surface, action, selection, border and focus colours; control, panel and page spacing; radius by role; elevation, edge and focus effects; UI fonts and type sizes; feedback, overlay and navigation motion; and chrome, overlay and toast layers. Lolly checks each value before it reaches CSS. Unknown paths, unsafe CSS, the wrong type and unresolved aliases stay out of the live app rather than half applying.

Two foundation values help when you start from a token library:

- `shape.radius` drives the derived radius scale, accepted as a string (`"6px"`) or a DTCG dimension object (`{ "value": 6, "unit": "px" }`). Set the value to `0px` for square controls or higher for rounder ones. Pill buttons follow `lolly.ui.radius.pill` (and **Buttons follow the corners** in **App appearance**), while circular controls (`--radius-round`, such as radio buttons) stay round (`999px`) even on `0px` corners.
- `space.base` drives Lolly's spacing rhythm (`.25×`, `.5×`, `.75×`, `1×`, `1.25×`, `1.5×`, `2×`, `3×`), so a system's base unit reaches panels and controls without copying each gap.
- `lolly.ui.depth` takes `"lit"` (the default) or `"flat"`. Flat replaces the five drop shadows with hairlines and removes decorative gradients while keeping focus rings and the dialog scrim, and steps aside under High contrast.
- `lolly.ui.mode` takes `"light"` or `"dark"` and sets the opening theme when the person has not stored a choice of their own, ahead of the OS colour scheme.

Choose **Download visible collection** in [Components](/#/components) to get the components on show as one `.penpot` archive of editable frames, with both token layers in its `tokens.json`. Each card's **Download as .penpot** takes one component, and **Download tokens.json** takes the tokens alone. The components hold sample data, not your sessions or content. A property Penpot cannot bind natively stays an editable resolved value and does not claim a live binding.

### App chrome from a design pack

A design pack can set the app's room for each theme: the page, the cards and side panels, the top bar, the menus and the text on them. Put a `color.chrome` group inside a theme set, beside the semantic slots. Every slot is an optional colour, usually an alias into your own palette.

| Slot | Sets | For | Left out |
|---|---|---|---|
| `page` | `--background` | the page | derived from `color.semantic.surface` at its own hue, lightness clamped into the theme's band and OKLCH chroma capped at `0.02` |
| `raised` | `--card` | cards, side panels and the top bar | worked out from `page` |
| `overlay` | `--popover` | menus, dialogs and popovers | the `raised` colour |
| `muted` | `--muted` and `--secondary` | wells, tracks and quiet fills | worked out from `page` |
| `hover` | `--accent` | hover and active surfaces | worked out from `page` |
| `edge` | `--border` and `--input` | hairlines and field edges | worked out from `page` |
| `ink` | `--foreground` and the card, popover, secondary and accent inks | body text on the chrome | `color.semantic.text` when derived, else Lolly's ink for the theme |
| `muted-ink` | `--muted-foreground` | secondary text | `color.semantic.muted` when derived, else Lolly's muted ink for the theme |
| `accent` | `--primary` and `--ring` | the interface's own accent, separate from the piece's primary | `color.semantic.primary` |
| `unsaved` | `--brand-warn` | the colour that marks unsaved work | see "Unsaved work" below |

The app reads its colours in the canonical option of every theme group other than light and dark. For the colourway group, the app reads the colourway the person chose in **Settings → Appearance**. A design system with [colourways](/info/colourways.html) keeps the app on the person's colourway, or on its canonical lead, while a piece on the canvas uses another. Lolly's blank starter brand states a warm newsprint room this way in its light and dark sets. A design system with no `color.chrome.page` takes a room derived from its semantic surface, text and muted colours; a surface more than `0.1` OKLCH lightness outside the theme's band leaves that theme in Lolly's own room.

**Keeping colour quiet around the canvas.** Lolly preserves the hue of a coloured surface and limits its OKLCH chroma to 0.02. When a design system offers several colourways and leaves the app page open, a pure white light surface or pure black dark surface can borrow a faint tint from the selected accent. Blues stay close to neutral in Light and pinks pick up a little warmth. The app can deepen a pale focus ring without changing the button fill. A declared page takes precedence.

Lolly Demo links the page and edges to its selected colourway. Spearmint keeps Avocado, Morning uses Meringue, Spring uses a warm blush and Beach uses a near-neutral white. Cards and menus stay white in Light. In Dark the panels take a trace of the night accent. Brand uses the light primary for its surfaces and the dark primary for its accent.

Here is a dark set with fixed surfaces like Lolly Demo's Spearmint colourway.

```json
{
  "dark": {
    "color": {
      "$type": "color",
      "chrome": {
        "page": { "$value": "{color.brand.liquorice}" },
        "raised": { "$value": "{color.brand.liquorice-raised}" },
        "overlay": { "$value": "{color.brand.liquorice-panel}" },
        "muted": { "$value": "{color.brand.liquorice-panel}" },
        "hover": { "$value": "#263239" },
        "edge": { "$value": "{color.brand.basalt}" },
        "ink": { "$value": "{color.brand.sugar}" },
        "muted-ink": { "$value": "{color.brand.pebble}" },
        "unsaved": { "$value": "{color.brand.honey}" }
      }
    }
  }
}
```

The slots set the same properties Lolly's own `tokens.css` sets, so everything in the app that reads a surface follows the pack. Three things are never set from here:

- the ink of the render canvas (`--foreground-canvas`): the canvas and the export stages always take the theme's own ink back at their edge, whatever `ink` the pack states, so a pack's chrome cannot move a pixel of an export;
- the destructive fills;
- the radius and spacing.

**When to use `lolly.ui.*` instead.** The `lolly.ui.color.*` roles set the app's `--ui-color-*` properties directly on the page, so High contrast does not undo them. They suit one fixed colour, such as a single canvas or border colour. Use `color.chrome.*` when the pack has a light room and a dark room, and when High contrast should still bring back Lolly's measured room.

::: details Slots you leave out
State a `page` and Lolly works the other surfaces out from it, in the page's hue. The steps are lightness in OKLCH, measured from the page:

| Slot | Light page | Dark and brand page |
|---|---|---|
| `raised` | 0.009 darker | 0.037 lighter |
| `muted` | 0.032 darker | 0.117 lighter |
| `hover` | 0.048 darker | 0.155 lighter |
| `edge` | 0.131 darker | 0.155 lighter |

An `edge` also carries more of the page's tint than the other surfaces: one and a half times the page's chroma, at least 0.01 and at most 0.04. Lightness stays between 0 and 1, and a colour that falls outside sRGB has its chroma reduced until it fits.
:::

::: details The checks a theme must pass
Each theme is checked pair by pair (`engine/src/interface-room.ts`). When an ink or muted ink reads under 4.5:1 on one of the room's surfaces, Lolly walks that ink in OKLCH lightness at its own hue until the ink reads 4.5:1 and keeps the room rather than dropping the theme. A surface outside its lightness band, or a failing High contrast brand pair, still leaves that theme in Lolly's own room. Findings for stated or refused rooms are shown in the studio, `lolly system context`, the pack build and the console. The other theme is judged on its own, and a value that does not parse counts as left out.

1. Every surface keeps the theme's lightness band in OKLCH: 0.85 to 1 for light, 0 to 0.4 for dark and 0.2 to 0.42 for brand.
2. The ink, yours or Lolly's, reads 4.5:1 or better on the page, `raised`, `overlay`, `muted` and `hover` (walked if needed).
3. The muted ink reads 4.5:1 or better on the page, `raised`, `overlay` and `muted` (walked if needed).
4. For the brand theme only, the inks and edge of Lolly's High contrast brand room still clear their bars on your surfaces.

Each applied theme also restates the error text colour, adjusted until it reads 4.5:1 on the pack's surfaces and on a danger wash over them.
:::

::: details High contrast, the brand theme and unsaved work
**High contrast.** While High contrast is on, the light and dark chrome (stated or derived), `color.chrome.accent` and flat depth step aside, and Lolly's own High contrast room shows for every pack. That room is measured against Lolly's own page. A pack's page under that room would let cards sink into the page. The brand chrome stays in force. The High contrast brand inks and edge win over the pack's own, which is why the fourth check exists. The unsaved colour is not a surface, so it applies under High contrast too.

**The brand theme.** Brand chrome is read only when the document's `$themes` declares a theme named `brand`, and then from that theme's set. Asking the token engine for a theme a document does not declare returns its default sets, which would give the brand theme the light values. Without a `brand` theme, the brand theme stays as Lolly builds it from the pack's primaries. Two High contrast measurements still use the brand room Lolly builds rather than a pack's brand chrome: the repair of the accent and the error text red. The checks above do not measure the accent in any theme either, because the semantic primaries own the accent. No shipped pack states brand chrome. A pack that does should check its accent and its error text in the brand theme with High contrast on.

**Unsaved work.** When any theme states `unsaved`, the colour moves out of the app's automatic pick into a block for each theme. The brand theme takes the brand set's colour, else the dark set's. A theme that states none takes the automatic pick: the colour in the pack nearest red to yellow, or Lolly's own amber when the pack has none. The label on the colour is black or white, whichever reads better.
:::

<!--i:eti-layers-->
## How the token engine is built

Four layers carry a token from a file to a tool:

1. **Engine:** [`engine/src/tokens.ts`](../engine/src/tokens.ts). Platform-agnostic, like `units.ts`. `createTokenSet(doc, { theme })` parses a document, passes group `$type` down, resolves `{}` aliases (chains included, safe against cycles), applies the theme and returns a flat lookup with `get`, `resolve`, `query({type})`, `colors()` and `themes()`. It knows only DTCG: no DOM, no storage and no brand.
2. **Catalog:** the pack's `tokens` asset, described above.
3. **User tokens:** the device-local store for tokens you create or import.
4. **Bridge:** `host.tokens`, an optional v1 capability: `get`, `colors`, `resolve` and `themes`, plus the optional `inspect`, `axes`, `family`, `list`, `active` and `snapshot` ([Host API](/info/host-api.html) lists them). Each shell implements it over the engine model and its sources. A shell that does not implement it is not token-driven. Loading works offline: it tries the prefetched core asset, then a direct fetch, then the built-in palette.

![Catalog and user tokens feed the engine token model, which resolves themes and aliases. The shell exposes that model through host.tokens so tools can look up resolved values.](/info/diagrams/concepts/token-resolution.svg)

[Token workflows](/info/token-workflows.html) covers inspecting tokens, choosing themes for one document, linking fields and reviewing changes.

<!--i:eti-clipboard-->
## Reference

- Engine model: [`engine/src/tokens.ts`](../engine/src/tokens.ts): `createTokenSet`, `resolveColorValue`, `colorToHex`, `isAlias`, `isTokenValue`, `TOKEN_EXT`.
- Tests: [`tests/tokens.test.ts`](../tests/tokens.test.ts) (model and format contract) and [`tests/tokens-value-path.test.ts`](../tests/tokens-value-path.test.ts) (URL and hydration round trip).
- Schema: [`schemas/tokens.schema.json`](../schemas/tokens.schema.json). The SUSE pack's document is generated by [`scripts/build-brand-tokens.ts`](../scripts/build-brand-tokens.ts).
- Bridge contract: `TokensAPI` in [`packages/core/src/host-v1/tokens.ts`](../packages/core/src/host-v1/tokens.ts), re-exported through `engine/src/bridge/host-v1.ts`. Web implementation: [`shells/web/src/bridge/tokens.ts`](../shells/web/src/bridge/tokens.ts).
