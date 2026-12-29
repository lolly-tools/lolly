# Lolly for utviklere

Den tekniske dokumentasjonen - for alle som lager verktøy, integrerer Lolly i en pipeline, drifter det selv, eller videreutvikler plattformen.

**Hva du får ut av det.** Bygg et verktøy én gang, så slutter forespørselen å komme tilbake til deg. Det repeterende «kan du ikke bare lage en til meg…» som spiser opp ettermiddagene dine, blir en mal andre fyller ut selv - korrekt, uten at du trenger å være involvert. Arbeidet ditt er vanlig HTML/CSS/JS: versjonskontrollert, diffbart, gjennomgåbart, og kjører på en åpen motor uten leverandørinnlåsing, så det forblir ditt. Automatiser produksjonskjøringen, så går tiden din til det interessante problemet, ikke den ti tusende eksporten.

Lolly er en plattformuavhengig **motor** som kjører samme renderingsvei på tvers av flere **skall** (web-PWA, Tauri desktop/mobil, CLI, TUI). Verktøy er **data, ikke medfølgende kode** - et manifest pluss en mal pluss valgfrie hooks - så nye verktøy leveres uten en app-oppdatering. Start med [Oversikt](/info/overview.html) for arkitekturen, og følg deretter sporet som passer det du bygger.

Ny på plattformen? **[Hurtigstart](/info/quickstart.html)** får en merkevare og din første rendering på plass før du går i dybden.

## Forstå arkitekturen



- **[Oversikt](/info/overview.html)** - hvorfor Lolly finnes, skillet mellom motor/skall/verktøy, kapabilitetsbroen, og de fastsatte arkitektoniske forpliktelsene.
- **[Design Tokens](/info/design-tokens.html)** - DTCG-tokenmodellen som merkevarer uttrykkes i, og hvordan verktøy bruker den.

## Lag verktøy

Hver kontroll nedenfor ble generert fra en deklarert inndata i `tool.json`. Du skriver manifestlinjen, verten tegner kontrollen, og samme modell driver CLI-en og URL-en.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Lag verktøy](/info/authoring-tools.html)** - den fullstendige guiden: manifest, mal, stiler, hooks, komposisjon og publisering.
- **[Lag ressurser](/info/authoring-assets.html)** - katalogressurser, nivåer, språkversjoner, paletter, temabare ikoner og fonter.
- **[Host API](/info/host-api.html)** - `HostV1`-kapabilitetsbroen som hvert verktøy skrives mot (det eneste API-et verktøy ser).
- **[URL-modus](/info/url-mode.html)** - hver inndata som en URL-parameter; reserverte parametre, kompakt koding, pakkede lenker.

## Kjør og integrer

- **[CLI](/info/cli.html)** - hodeløs rendering; samme renderingsvei som GUI-et, styrt av `--foo=bar`-argv.
- **[TUI](/info/tui.html)** - det interaktive terminalskallet.
- **[MCP Server](/info/mcp.html)** - det innebygde endepunktet som lar en AI-agent oppdage og kjøre verktøy.
- **[AI-agenter](/info/ai-agents.html)** - å styre Lolly fra en modell: en URL er API-et.
- **[Chrome-utvidelse](/info/extension.html)** - fang en direkte URL som en gjenbrukbar ressurs.

## Lever og drift det

- **[Byggeguide](/info/build-guide.html)** - bygg alle mål: CLI, TUI, desktop, mobil.
- **[Driftsetting](/info/deployment.html)** - nettappen, appene og bakgrunnstjenestene; hvor hver del kjører.
- **[Konfigurasjon](/info/configuration.html)** - profiler, merkevarepakker, funksjonssperring, funksjonsflagg og katalogvalidering.

## Tillit og data

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Content Credentials-identitet](/info/content-credentials-identity.html)** - CA-utstedt signering for C2PA på enheten; motorkontrakter og driftshåndboken for operatører.
- **[Dataoverføring](/info/data-transfer.html)** - `lolly-backup`-pakken: konvolutt, integritet og garantier på tvers av skall.
- **[Om](/info/about.html)** - prosjektet, lisensgrensen og repositoriet.
