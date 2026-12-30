# Start

Open een kant-en-klaar ontwerp, pas de tekst aan en exporteer je eigen versie. Je hebt geen account nodig.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Meer voorbeelden](/info/examples.html) · [Je eerste bestand maken, stap voor stap](/info/make-something.html) · [Wat is Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Voeg je merk toe

lolly.tools opent met [Lolly Demo](/info/lolly-demo.html), een voorbeeld van een design system. Stel je eigen in en elke tool gebruikt jouw kleuren, lettertypen en logo.

![De ruimte Colours van Lolly Design System Setup bij een nieuw design system: één live kleurstip, één veld en de volledige eerste beslissing](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Open [Lolly Design System Setup](/#/start) en begin met wat je hebt:

- <!--i:palette--> **Eén kleur.** Kies je hoofdkleur. Lolly maakt daar een palet van, met een lichte en een donkere look.
- <!--i:upload--> **Een tokenbestand.** **Toevoegen vanuit…** accepteert een tokenbestand uit Penpot of Tokens Studio, een SVG of een `LollyBrand`-pakket.
- <!--i:pentool--> **Een kant-en-klaar ontwerp.** Kies in Lolly Design **Ontwerp importeren** en open een [bestand uit Figma, Penpot, Illustrator, InDesign of PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Merkrichtlijnen.** [Van merkrichtlijnen naar een design system](/info/onboard-a-brand.html) behandelt een hele identiteit.

Je kunt na één kleur stoppen. [Lolly Design System Setup](/info/brand-studio.html) legt elke ruimte uit.

::: details Een design system bekijken, wisselen en delen
- **Het actieve bekijken** doe je onder **Instellingen → Design system**.
- **Wisselen** doe je onder **Instellingen → Voorkeuren → Design systems**. Een organisatie kan er meerdere hebben. [Merkarchitecturen](/info/brand-architectures.html) vergelijkt de mogelijkheden.
- **Delen** doe je met een `LollyBrand`-bestand. Een collega importeert het bestand en krijgt dezelfde kleuren, lettertypen en regels.
- **Een beheerd design system** komt van je organisatie en heeft een slotje. Maak een kopie om het te bewerken.

![Het tabblad Design system in Instellingen: het actieve design system als omslag met pagina's](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Voor ontwikkelaars: een merkpakket bouwen vanaf de opdrachtregel
`ingest:brand` leest een `tokens.json`, een map met tokensets en `$metadata.json`, of een `project.penpot`-archief.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registreert het merk als profiel en bouwt de catalogus ervan. Voer opdrachten uit met `LOLLY_PROFILE=acme` om het nieuwe pakket te gebruiken. Zie [Configuratie](/info/configuration.html) en [Design tokens](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Importeer wat je al hebt

- <!--i:pentool--> **Ontwerpen** openen in Lolly Design, en de tekst en lagen blijven bewerkbaar. In [Een ontwerp importeren](/info/design-import.html) staat elk formaat.
- <!--i:document--> **Presentaties.** Zet er een PowerPoint-bestand in en gebruik de dia's, of [zet de hele presentatie om naar je design system](/info/rebrand.html).
- <!--i:layers--> **Gegevens.** Plak een tabel of sleep een CSV-bestand om een grafiek, een agenda of een set tickets te vullen.

Je bestanden worden op je apparaat gelezen. Een website kan ook [een bestand via een link in Lolly openen](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Maak er veel, deel en automatiseer

Eén poster en vier rijen in een spreadsheet:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Maak één bestand per rij** in [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Deel een link** die hetzelfde ontwerp op een ander scherm opent, of [bepaal welke delen anderen mogen wijzigen](/info/create-a-tool.html).
- <!--i:download--> **Exporteer** voor drukwerk, scherm of video. [Een bestand exporteren](/info/exporting.html) behandelt afmetingen en formaten.
- <!--i:cpu--> **Automatiseer** met [een AI-assistent](/info/collaborating-with-agents.html), [de opdrachtregel](/info/cli.html) of [MCP](/info/mcp.html).
