# Slik fungerer Lolly

Et Lolly-verktøy har reglene for én type fil: oppsettet, skriften, fargene og hvilke deler andre kan endre. Du, en kollega, et skript eller en AI-agent fyller ut feltene, og hver fil følger de reglene.

<!--i:eti-repeat-->
## Ett verktøy, dine regler, mange filer

Sett opp verktøyet én gang. Da får hver fil den samme skriften, fargen og avstanden, fra ett kort til et regneark med rader på et titalls språk.

![Verktøyet Wordmark med Form skrevet i tekstfeltet og det ferdige rosa navnetrekket ved siden av kontrollene](/info/shots/aud-rules-in-the-tool.svg)

Den som lager fil nummer hundre, skriver bare teksten, så det er mindre å kontrollere.

<!--i:eti-users-->
## Hvem bruker et verktøy

Tre roller i en organisasjon arbeider med ett kampanjekort.

![En designer setter reglene én gang i et verktøy; en utvikler kjører det fra et skript og hvem som helst kan fylle ut feltene; begge lager ferdige filer](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **En designer bestemmer reglene.** Designeren setter opp kortet i Lolly Design med merkevarens skrift og farger og velger hvilke felt som skal være åpne. Det gjøres én gang.
- <!--i:code--> **En utvikler skalerer verktøyet.** Det samme verktøyet kjører i et nattlig skript på kommandolinjen. Et ferskt diagram eller en ny språkversjon er klar hver morgen.
- <!--i:people--> **Alle kan fylle det ut.** En selger på et fly, uten nett og uten designutdanning, åpner verktøyet og lager kortet til møtet i morgen.
:::

Utviklerens oppdaterte diagram er en gjengivelse som denne, laget av en datastreng og noen få innstillinger:

![Et stablet arealdiagram med tittel, tre serier i bånd fra en kjølig palett, akser og forklaring](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Fire veier til en fil

Alle veiene kjører den samme motoren på det samme verktøyet, slik at filen et skript lager, samsvarer med den du forhåndsviser i appen.

Hver kontroll nedenfor ble generert fra en deklarert inndata i `tool.json`. Du skriver manifestlinjen, verten tegner kontrollen, og samme modell driver CLI-en og URL-en.

- <!--i:people--> **I appen, én om gangen.** Åpne et verktøy, fyll ut feltene og trykk på **Eksporter**. [Lag din første fil](/info/make-something.html) tar deg gjennom det.
- <!--i:layers--> **I appen, mange på én gang.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) tar en innlimt eller importert tabell og gjengir én ferdig fil per rad.
- <!--i:cpu--> **Fra et skript eller en AI-agent.** [CLI-en](/info/cli.html) kjører et verktøy uten grensesnitt, og [MCP-serveren](/info/mcp.html) lar en agent finne og kjøre verktøy. En lenke til et verktøy har også med det som er fylt ut.
- <!--i:server--> **Gjennom organisasjonens server.** [Lolly Work](/info/organisation.html) gjengir på serveren med organisasjonens innlogging og verktøyregler, tar vare på jobber som kan gjenopptas, og lagrer resultatet til det lastes ned eller leveres etter godkjenning.

Hvilken vei en jobb kan bruke, avhenger av verktøyets formater og hva vertsmiljøet kan gjøre. Noen formater trenger en nettleser, så kommandolinjen sender dem videre til et nettleserlag. [Gjengi med CLI](/info/cli-rendering.html) lister hvilke formater som gjengis hvor.

<!--i:eti-monitor-->
## Hva kjører hvor

Oppretting, redigering og eksport kjøres på enheten din, uten konto. En funksjon som trenger en server, for eksempel Sync eller sending av en fil til en tilkoblet tjeneste, kobler seg bare til når du bruker den funksjonen. Med Lolly Work bruker delte prosjekter, direkte redigering i team, godkjenninger og serverjobber organisasjonens server. [Hva kjører hvor](/info/compare.html#what-runs-where) viser de to delene side om side.

<!--i:eti-graduation-cap-->
## Les videre

- [Lag din første fil](/info/make-something.html), for å prøve det nå.
- [Start](/info/quickstart.html), for å legge inn ditt eget designsystem.
- [Automatiser](/info/builders.html), for kommandolinjen, lenker og agenter.
- [Lolly-arkitektur](/info/overview.html), for bidragsytere: motoren, skallene og reglene som holder dem sammen.
