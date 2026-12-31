# Lolly and Penpot

Use Penpot for shared design, components and prototypes. Use **Lolly Export** inside Penpot to set the physical size and inks for a board. Open a copy in **Lolly Design** when you want to make repeatable versions from data.

_Last checked: 31 December 2026._

<!--i:eti-award-->
## When to keep the Penpot file

Keep [components](https://help.penpot.app/user-guide/design-systems/components/), [prototypes](https://help.penpot.app/user-guide/prototyping-testing/prototyping/) and developer handoff in the shared Penpot file. Both projects read [DTCG design tokens](https://help.penpot.app/user-guide/design-systems/design-tokens/). Check aliases, typefaces and modes after an import.

[Import a design](/info/design-import.html) opens a `.penpot` copy in Lolly. Check a nested layout at two widths before turning the approved fields into a [reusable tool](/info/create-a-tool.html). **Send to Penpot** creates another file. Later edits to the original stay in Penpot.

<!--i:eti-stamp-->
## Can I print a Penpot board?

Ask the printer for the trim size, bleed, colour space, output profile and treatment of black text. In a [36-page Penpot project](https://community.penpot.app/p/20654), the printer requested RGB PDF/X-4. The designer supplied sRGB with live text and embedded fonts. The printer's raster image processor (RIP) recognised the type and put black letters on the black plate alone. A [second contributor](https://community.penpot.app/p/20657) recommended Lolly's ink controls for specifying CMYK values.

| Printer asks for | How to approach the job |
|---|---|
| Exact CMYK for a brand colour | In [Lolly Export for Penpot](https://penpot.app/penpothub/plugins/lolly-export), enter all four percentages for that swatch. Inspect the exported plates. |
| Live type with embedded fonts | Version 2.0.0 outlines text. Check for visible text objects and embedded fonts. Ask the printer to check a sample page. |
| Colour to the cut edge | Version 2.0.0 adds space for bleed. Inspect the area outside the trim line. Artwork must reach the bleed edge. |
| A named spot ink | Check the plate by name, then toggle the process plates off. Confirm that the intended artwork remains. |

## What we tested

We exported the same square SVG through the plugin converter and Lolly's web exporter. Both produced a **210 mm trim** with a **3 mm bleed box** on each side. The published plugin revision we tested left that extra area white. Lolly extended the solid background in this example.

::: details Repeat the print check
1. Draw a square with a solid background reaching each edge. Add black text, a black rectangle and a green swatch. Keep a reference image.
2. Set both dimensions to 210 mm, bleed to 3 mm and enable crop marks. Export RGB and CMYK copies. For the CMYK copy, lock one colour and name one spot ink.
3. Check for a 210 × 210 mm TrimBox inside a 216 × 216 mm BleedBox. The full page can be larger to accommodate marks. Look for actual colour in the bleed.
4. In [Output Preview](https://helpx.adobe.com/acrobat/using/previewing-output-acrobat-pro.html), isolate each plate. Check the small text, swatch and picture edges. Inspect the visible glyphs as objects. A searchable text layer can sit over outlined letters.

We used the [plugin 2.0.0 source](https://github.com/lolly-tools/lolly-plugins-penpot-export/commit/c040cbde78b9e3e622c17a4495b79161b04de51a) and [Lolly's web exporter](https://github.com/lolly-tools/lolly/commit/f3af855ca4679c5972852f62784fc34abc2b4d54). The test started from SVG, after Penpot's board export. Both CMYK files kept the requested 0/88/55/0 process values and put solid black type on the black plate alone. Only the web exporter set black to overprint in this test.

Poppler rejected the plugin's spot name on that revision. In a [follow-up test of the proposed changes](https://github.com/lolly-tools/lolly-plugins-penpot-export/pull/7), Ghostscript produced a separate ProofGreen plate. The solid fill reached the bleed edge and the live text option embedded a TrueType subset. Run a sample with your installed version before delivery.

In the original 2.0.0 revision, embedding a press profile declares the intended printing condition. That revision used a simple conversion for unlocked colours. The proposed update applies a supplied press profile to unlocked CMYK vector artwork. Without a destination profile, neither CMYK sample declared PDF/X conformance.
:::

[Print settings in Lolly](/info/exporting.html#print) cover profiles, marks and spot colours. For PDF/X, request a preflight report against the printer's specification.

Lolly is independent of Penpot.
