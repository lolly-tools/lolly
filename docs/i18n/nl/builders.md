# Lolly voor Bouwers

De technische documentatie - voor iedereen die tools schrijft, Lolly in een pipeline integreert, het zelf host, of het platform uitbreidt.

**Wat levert het jou op.** Bouw een tool één keer en het verzoek komt niet meer bij je terug. Het steeds terugkerende "kun je even een … voor me maken" dat je middagen opslokt, wordt een sjabloon dat andere mensen zelf invullen - correct, zonder dat jij ertussen hoeft te zitten. Je werk is gewoon HTML/CSS/JS: versiebeheerd, diffbaar, review-baar, en draait op een open engine zonder vendor lock-in, dus het blijft van jou. Automatiseer de productierun en je tijd gaat naar het interessante probleem, niet naar de tienduizendste export.

Lolly is een platformonafhankelijke **engine** die hetzelfde renderpad gebruikt op meerdere **shells** (web PWA, Tauri desktop/mobile, CLI, TUI). Tools zijn **data, geen gebundelde code** - een manifest plus een template plus optionele hooks - zodat nieuwe tools verschijnen zonder app-update. Begin met het [Overzicht](/info/overview.html) voor de architectuur, en volg dan het traject dat past bij wat je bouwt.

Nieuw bij het platform? De **[Quickstart](/info/quickstart.html)** zet een merk en je eerste render neer voordat je de diepte ingaat.

## De architectuur begrijpen



- **[Overzicht](/info/overview.html)** - waarom Lolly bestaat, de scheiding tussen engine/shell/tools, de capability bridge, en de vastgelegde architecturale keuzes.
- **[Design Tokens](/info/design-tokens.html)** - het DTCG-tokenmodel waarin merken worden uitgedrukt, en hoe tools deze gebruiken.

## Tools schrijven

Elk besturingselement hieronder is gegenereerd uit een gedeclareerde input in `tool.json`. Jij schrijft de manifest-regel, de host tekent de widget, en hetzelfde model stuurt de CLI en de URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Tools schrijven](/info/authoring-tools.html)** - de volledige handleiding: manifest, template, styles, hooks, compositie, en publiceren.
- **[Assets schrijven](/info/authoring-assets.html)** - catalogusassets, tiers, locales, paletten, thema-ondersteunende iconen en lettertypen.
- **[Host API](/info/host-api.html)** - de `HostV1` capability bridge waartegen elke tool wordt geschreven (de enige API die tools zien).
- **[URL Mode](/info/url-mode.html)** - elke input als een URL-parameter; gereserveerde params, compacte encoding, packed links.

## Draaien & integreren

- **[CLI](/info/cli.html)** - headless rendering; hetzelfde renderpad als de GUI, aangestuurd door `--foo=bar` argv.
- **[TUI](/info/tui.html)** - de interactieve terminal-shell.
- **[MCP Server](/info/mcp.html)** - het native endpoint waarmee een AI-agent tools kan ontdekken en uitvoeren.
- **[AI Agents](/info/ai-agents.html)** - Lolly aansturen vanuit een model: een URL is de API.
- **[Chrome Extension](/info/extension.html)** - leg een live URL vast als herbruikbare asset.

## Uitrollen & beheren

- **[Build Guide](/info/build-guide.html)** - bouw elk doel: CLI, TUI, desktop, mobile.
- **[Deployment](/info/deployment.html)** - de webapp, de apps, en de backend-services; waar elk onderdeel draait.
- **[Configuration](/info/configuration.html)** - profielen, brand packs, capability gating, feature flags, en catalogusvalidatie.

## Vertrouwen & data

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Content Credentials Identity](/info/content-credentials-identity.html)** - door een CA uitgegeven ondertekening voor on-device C2PA; engine-contracten en het operator-runbook.
- **[Data Transfer](/info/data-transfer.html)** - de `lolly-backup`-bundel: envelope, integriteit, en cross-shell garanties.
- **[About](/info/about.html)** - het project, de licentiegrens, en de repository.
