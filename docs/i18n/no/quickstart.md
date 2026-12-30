# Start

Åpne et ferdig eksempel, bytt ut teksten og eksporter ditt eget. Du trenger ingen konto.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Flere eksempler](/info/examples.html) · [Lag din første fil, steg for steg](/info/make-something.html) · [Hva er Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Legg inn merkevaren din

lolly.tools åpnes i [Lolly Demo](/info/lolly-demo.html), et eksempeldesignsystem. Sett opp ditt eget, så bruker alle verktøyene fargene, skriftene og logoen din.

![Colours-rommet i Lolly Design System Setup med et nytt designsystem: én levende fargebrikke, ett felt og hele den første avgjørelsen](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Åpne [Lolly Design System Setup](/#/start) og begynn med det du har:

- <!--i:palette--> **Én farge.** Velg hovedfargen din. Lolly lager en palett av den, med et lyst og et mørkt uttrykk.
- <!--i:upload--> **En tokenfil.** **Legg til fra…** tar imot en tokenfil fra Penpot eller Tokens Studio, en SVG eller en `LollyBrand`-pakke.
- <!--i:pentool--> **Et ferdig design.** I Lolly Design velger du **Importer et design** og åpner en [fil fra Figma, Penpot, Illustrator, InDesign eller PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **En merkevarehåndbok.** [Fra merkevarehåndbok til designsystem](/info/onboard-a-brand.html) dekker en hel identitet.

Du kan stoppe etter én farge. [Lolly Design System Setup](/info/brand-studio.html) forklarer hvert rom.

::: details Se, bytt og del et designsystem
- **Se det aktive** i **Innstillinger → Designsystem**.
- **Bytt** i **Innstillinger → Preferanser → Designsystemer**. En organisasjon kan ha flere. [Merkevarearkitekturer](/info/brand-architectures.html) sammenligner måtene å organisere dem på.
- **Del** et designsystem som en `LollyBrand`-fil. En kollega importerer filen og får de samme fargene, skriftene og reglene.
- **Et administrert designsystem** kommer fra organisasjonen din og har en lås. Lag en kopi for å redigere det.

![Fanen Designsystem i Innstillinger: det aktive designsystemet som et omslag og sider](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details For utviklere: bygg en merkevarepakke fra kommandolinjen
`ingest:brand` leser en `tokens.json`, en mappe med tokensett og `$metadata.json` eller et `project.penpot`-arkiv.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registrerer merkevaren som en profil og bygger katalogen. Kjør med `LOLLY_PROFILE=acme` for å bruke den nye pakken. Se [Konfigurasjon](/info/configuration.html) og [Designtokener](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Hent inn det du allerede har

- <!--i:pentool--> **Design** åpnes i Lolly Design med redigerbar tekst og redigerbare lag. [Importer et design](/info/design-import.html) lister opp hvert format.
- <!--i:document--> **Presentasjoner.** Slipp inn en PowerPoint-fil og bruk lysbildene, eller [flytt hele presentasjonen til designsystemet ditt](/info/rebrand.html).
- <!--i:layers--> **Data.** Lim inn en tabell eller slipp en CSV-fil for å fylle ut et diagram, en agenda eller et sett med billetter.

Filene dine leses på enheten din. Et nettsted kan også [åpne en fil i Lolly fra en lenke](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Lag mange, del og automatiser

Én plakat og fire rader i et regneark:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Lag én for hver rad** i [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Del en lenke** som åpner det samme på en annen skjerm, eller [bestem hvilke deler andre kan endre](/info/create-a-tool.html).
- <!--i:download--> **Eksporter** til trykk, skjerm eller video. [Eksporter en fil](/info/exporting.html) dekker størrelser og formater.
- <!--i:cpu--> **Automatiser** med [en AI-assistent](/info/collaborating-with-agents.html), [kommandolinjen](/info/cli.html) eller [MCP](/info/mcp.html).
