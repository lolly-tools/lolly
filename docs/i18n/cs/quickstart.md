# Začni

Otevři hotovou věc, změň slova a exportuj vlastní verzi. Nepotřebuješ účet.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Další ukázky](/info/examples.html) · [Vytvoř svůj první soubor krok za krokem](/info/make-something.html) · [Co je Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Přidej svou značku

lolly.tools se otevírá v [Lolly Demo](/info/lolly-demo.html), ukázkovém designovém systému. Nastav si vlastní a všechny nástroje použijí tvoje barvy, písma a logo.

![Sekce Colours v Lolly Design System Setup u nového designového systému: jeden živý vzorek barvy, jedno pole a celé první rozhodnutí](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Otevři [Lolly Design System Setup](/#/start) a začni tím, co máš:

- <!--i:palette--> **Jedna barva.** Vyber svou hlavní barvu. Lolly z ní vytvoří paletu se světlým a tmavým vzhledem.
- <!--i:upload--> **Soubor tokenů.** **Přidat z…** přijme soubor tokenů z Penpotu nebo Tokens Studio, SVG nebo balíček `LollyBrand`.
- <!--i:pentool--> **Hotový návrh.** V Lolly Design zvol **Importovat design** a otevři [soubor Figma, Penpot, Illustrator, InDesign nebo PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Manuál značky.** [Od manuálu značky k designovému systému](/info/onboard-a-brand.html) pokrývá celou identitu.

Stačí ti i jedna barva. Všechny části vysvětluje [Lolly Design System Setup](/info/brand-studio.html).

::: details Zobraz, přepni a sdílej designový systém
- **Aktivní systém uvidíš** v části **Nastavení → Systém designu**.
- **Přepneš ho** v části **Nastavení → Předvolby → Designové systémy**. Organizace jich může mít několik. Možná uspořádání srovnávají [Architektury značky](/info/brand-architectures.html).
- **Sdílej** designový systém jako soubor `LollyBrand`. Kolega ho importuje a získá stejné barvy, písma a pravidla.
- **Spravovaný designový systém** pochází od tvé organizace a má zámek. Pokud ho chceš upravit, vytvoř si kopii.

![Karta Systém designu v části Nastavení: aktivní designový systém jako obálka a stránky](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Pro vývojáře: sestav balíček značky z příkazového řádku
`ingest:brand` čte `tokens.json`, složku sad tokenů s `$metadata.json` nebo archiv `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` zaregistruje značku jako profil a sestaví její katalog. Nový balíček použiješ spuštěním s `LOLLY_PROFILE=acme`. Viz [Konfigurace](/info/configuration.html) a [Designové tokeny](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Přenes sem, co už máš

- <!--i:pentool--> **Návrhy** se otevřou v Lolly Design s upravitelným textem a vrstvami. Jednotlivé formáty uvádí [Importovat návrh](/info/design-import.html).
- <!--i:document--> **Prezentace.** Přetáhni soubor PowerPoint a použij jeho snímky nebo [převeď celou prezentaci do svého designového systému](/info/rebrand.html).
- <!--i:layers--> **Data.** Vlož tabulku nebo přetáhni soubor CSV a vyplň graf, program nebo sadu vstupenek.

Soubory se čtou na tvém zařízení. Web může také [otevřít soubor v Lolly z odkazu](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Vytvářej ve velkém, sdílej a automatizuj

Jeden plakát a čtyři řádky v tabulce:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Vytvoř soubor pro každý řádek** v [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Sdílej odkaz**, který otevře stejnou práci na jiné obrazovce, nebo [nastav, co smějí ostatní měnit](/info/create-a-tool.html).
- <!--i:download--> **Exportuj** pro tisk, obrazovku nebo video. Velikosti a formáty popisuje [Export souboru](/info/exporting.html).
- <!--i:cpu--> **Automatizuj** pomocí [asistenta AI](/info/collaborating-with-agents.html), [příkazového řádku](/info/cli.html) nebo [MCP](/info/mcp.html).
