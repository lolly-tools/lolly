# Start

Öppna en färdig design, ändra texten och exportera din egen version. Du behöver inget konto.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Fler exempel](/info/examples.html) · [Skapa din första fil, steg för steg](/info/make-something.html) · [Vad är Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Lägg in ditt varumärke

lolly.tools öppnas i [Lolly Demo](/info/lolly-demo.html), ett designsystem som exempel. Ställ in ditt eget, så använder alla verktyg dina färger, typsnitt och din logotyp.

![Rummet Colours i Lolly Design System Setup för ett nytt designsystem: ett levande färgprov, ett fält och hela det första beslutet](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Öppna [Lolly Design System Setup](/#/start) och börja med det du har:

- <!--i:palette--> **En färg.** Välj din huvudfärg. Lolly gör en palett av den, med ett ljust och ett mörkt utseende.
- <!--i:upload--> **En tokenfil.** **Lägg till från…** tar emot en tokenfil från Penpot eller Tokens Studio, en SVG eller ett `LollyBrand`-paket.
- <!--i:pentool--> **En färdig design.** Välj **Importera en design** i Lolly Design och öppna en [fil från Figma, Penpot, Illustrator, InDesign eller PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Varumärkesriktlinjer.** [Från varumärkesriktlinjer till designsystem](/info/onboard-a-brand.html) går igenom en hel identitet.

Du kan stanna efter en färg. [Lolly Design System Setup](/info/brand-studio.html) förklarar varje rum.

::: details Visa, byt och dela ett designsystem
- **Visa det aktiva** i **Inställningar → Designsystem**.
- **Byt** i **Inställningar → Preferenser → Designsystem**. En organisation kan ha flera. [Varumärkesarkitekturer](/info/brand-architectures.html) jämför uppläggen.
- **Dela** ett designsystem som en `LollyBrand`-fil. En kollega importerar filen och får samma färger, typsnitt och regler.
- **Ett hanterat designsystem** kommer från din organisation och har ett lås. Gör en kopia om du vill redigera det.

![Fliken Designsystem i Inställningar: det aktiva designsystemet som ett omslag med sidor](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details För utvecklare: bygg ett varumärkespaket från kommandoraden
`ingest:brand` läser en `tokens.json`, en mapp med tokenuppsättningar och `$metadata.json` eller ett `project.penpot`-arkiv.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registrerar varumärket som en profil och bygger dess katalog. Kör med `LOLLY_PROFILE=acme` för att använda det nya paketet. Se [Konfiguration](/info/configuration.html) och [Designtokens](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Ta in det du redan har

- <!--i:pentool--> **Designer** öppnas i Lolly Design med text och lager som går att redigera. [Importera en design](/info/design-import.html) listar varje format.
- <!--i:document--> **Presentationer.** Släpp in en PowerPoint-fil och använd bilderna, eller [flytta hela presentationen till ditt designsystem](/info/rebrand.html).
- <!--i:layers--> **Data.** Klistra in en tabell eller släpp en CSV-fil för att fylla i ett diagram, en agenda eller en uppsättning biljetter.

Dina filer läses på din enhet. En webbplats kan också [öppna en fil i Lolly från en länk](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Skapa många, dela och automatisera

En affisch och fyra rader i ett kalkylark:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Skapa en fil för varje rad** i [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Dela en länk** som öppnar samma design på en annan skärm, eller [bestäm vilka delar andra får ändra](/info/create-a-tool.html).
- <!--i:download--> **Exportera** för tryck, skärm eller video. [Exportera en fil](/info/exporting.html) går igenom storlekar och format.
- <!--i:cpu--> **Automatisera** med [en AI-assistent](/info/collaborating-with-agents.html), [kommandoraden](/info/cli.html) eller [MCP](/info/mcp.html).
