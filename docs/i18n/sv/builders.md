# Lolly för utvecklare

Skapa Lolly-filer från en länk, ett skript, kommandoraden eller en AI-agent.

::: try attendance-bars
:::

Den här länken öppnar diagrammet med dina egna siffror:

```
https://lolly.tools/t/chart?chartType=bar&data=City,Day,Night%0ABrisbane,4200,6100%0ADubai,3900,6800
```

<!--i:eti-train-->
## Fyra sätt att börja

::: cards
- <!--i:eti-link--> **[En länk](/info/url-mode.html)** Varje fält i ett verktyg kan ligga i adressen. Ingen installation och inget konto.
- <!--i:eti-keyboard--> **[Kommandoraden](/info/cli.html)** Rendera en fil eller en mapp med filer i ett skript eller ett bygge.
- <!--i:eti-chat--> **[En AI-agent](/info/mcp.html)** Anslut en assistent och be om ett diagram, en namnbricka eller en presentation.
- <!--i:eti-building--> **[Organisationens server](/info/work-automation-api.html)** Skicka jobb till Lolly Work API och hämta filerna.
:::

Alla sätt använder samma verktyg, så ett skript och en människa får samma fil.

<!--i:eti-hammer-->
## Gör ditt eget verktyg

Ett verktyg är en mapp med en lista över indata, en mall och lite CSS. Lolly ritar formuläret, förhandsvisningen och exportmenyn.

::: steps
- <!--i:eti-pen-tool--> **[Bygg ett verktyg](/info/authoring-tools.html)** Följ guiden med ett exempel som fungerar.
- <!--i:eti-chat--> **[Eller be en agent](/info/agents-make-tools.html)** Agenten skriver verktyget, kontrollerar filerna och packar ihop dem så att du kan öppna dem.
- <!--i:eti-file-plus--> **[Lägg till mallar](/info/tool-starters.html)** Ge andra färdiga exempel att utgå från.
:::

<!--i:eti-search-->
## Alla guider

::: cols
## Länkar och agenter

- [Rita en bild från en webbadress](/info/render-from-url.html)
- [Länkar som gör något när de öppnas](/info/url-export.html)
- [Länkar till platser i appen](/info/url-app-links.html)
- [AI-agenter](/info/ai-agents.html)
- [Redigera ett öppet dokument med en agent](/info/open-document-agents.html)
- [Bjud in en agent till ett delat dokument](/info/work-document-agents.html)
- [Börja med vad designen ska göra](/info/visual-intent.html)
- [Varumärkesfärdigheter](/info/brand-skills.html)

## Kommandoraden

- [Rendera med CLI](/info/cli-rendering.html)
- [Filer](/info/cli-files.html)
- [Presentationer](/info/cli-decks.html)
- [Batcher och jobb](/info/cli-automation.html)
- [Kontrollera innan du publicerar](/info/production-checks.html)
- [Signera från terminalen](/info/cli-signing.html)
- [Terminalappen](/info/tui.html)

## Filer för designsystem

- [Designtokens](/info/design-tokens.html)
- [Tokenflöden](/info/token-workflows.html)
- [Varumärkespaket](/info/brand-pack.html)
- [Tillgångar](/info/authoring-assets.html)
- [Importera en design](/info/design-import.html)
- [Sätt upp ett designsystem](/info/brand-studio.html)

## Lolly Work

- [API:et](/info/work-api.html)
- [Kommandoraden lw](/info/work-cli.html)
- [Lärsystem](/info/learning-integration.html)
- [Uppladdningar som kan återupptas](/info/work-resumable-uploads.html)

## Så är Lolly byggt

- [Arkitektur](/info/overview.html)
- [Begränsningar](/info/constraints.html)
- [Determinism](/info/determinism.html)
- [Reproducerbarhet](/info/reproducibility.html)
- [Hämta källkoden](/info/contributing-setup.html)
- [Byggguide](/info/build-guide.html)
- [Profiler och konfiguration](/info/configuration.html)
- [Hotmodell](/info/threat-model.html)

## Referens

- [Host-API](/info/host-api.html)
- [Verktygsmanifest](/info/tool-manifest.html)
- [Reserverade URL-parametrar](/info/url-parameters.html)
- [CLI-referens](/info/cli-reference.html)
- [Dataöverföring](/info/data-transfer.html)
- [Ordlista](/info/glossary.html)
:::
