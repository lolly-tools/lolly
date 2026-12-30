# Nettleserutvidelse

En nettside kan ikke lese pikslene på et annet nettsted. I en Chromium-basert nettleser (Chrome, Edge, Brave, Arc eller Opera, fra Chrome 111) lar den gratis utvidelsen **Lolly URL Screenshot** Lolly-nettappen ta skjermbilder av en side med samme opptaksmetode som skrivebordsappen bruker. Med utvidelsen installert:

- **[Lolly URL Screenshot](/t/url-shot)** lagrer siden du satte sammen, som en fil;
- en nettadresse limt inn i et bildefelt kan bli et skjermbilde av den siden, med **Screenshot this page**;
- kilden **Website** i [Lolly Design System Setup](/info/brand-studio.html) kan lese én side for å starte et designsystem.

Du godkjenner hver forespørsel, og skrivebordsappen gjør de samme jobbene uten utvidelsen.

<!--i:eti-checklist-->
## Før du installerer

Uten utvidelsen åpnes **Lolly URL Screenshot** fortsatt, og du kan sette opp et skjermbilde. En merknad øverst i kontrollene til verktøyet forklarer hva som mangler.

![Merknaden i URL Screenshot-verktøyet som tilbyr utvidelsen, vist når skjermbilde til fil ikke har noen vert å kjøre på](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Alle kontroller virker uten utvidelsen: mål-URL-en, rulledybden, ventetiden for stabilisering, beskjæringsmargene og omfargingen. Bare selve opptaket trenger utvidelsen.

![Kontrollene i Lolly URL Screenshot med mål-URL, rulledybde, ventetid for stabilisering og beskjæringsmarger, alle tilgjengelige før utvidelsen er på plass](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Installer

**Last den inn selv (utviklere).** Kildekoden til utvidelsen ligger i repositoriet under `shells/chrome-extension/`. Pakketrinnet bygger produksjonspakken fra den mappen. Pakken virker med Lolly på `https://lolly.tools` og på alle [arbeidsområdeadresser du legger til](#use-the-extension-with-your-own-lolly).

1. Kjør `pnpm run pack:chrome-extension`. Den bygger pakken i `dist/chrome-extension/`.
2. Åpne `chrome://extensions`.
3. Slå på **Developer mode** (øverst til høyre).
4. Klikk på **Load unpacked** og velg mappen `dist/chrome-extension/`.
5. Last Lolly-fanen på nytt. Lolly oppdager utvidelsen når siden lastes, og meldingen «Get the extension» forsvinner. **Lolly URL Screenshot** (under Utilities) kan da lagre skjermbilder til en fil og fungerer i Lolly Batch-modus.

::: details For en lokal utviklingsserver eller kildemappen
For en lokal utviklingsserver kjører du `pnpm run pack:chrome-extension:dev` og laster inn `dist/chrome-extension-dev` i stedet. Den pakken godtar også `http://localhost:5173` og har **Development** i navnet.

Å laste inn selve mappen `shells/chrome-extension/` virker også for PNG-skjermbilder. Den mappen mangler skriptet som går gjennom siden og blir lagt inn når utvidelsen pakkes. En SVG fra den mappen inneholder et skjermbilde, ikke former.
:::

<!--i:eti-link-->
## Bruk utvidelsen med din egen Lolly

Hvis organisasjonen din kjører sin egen Lolly, for eksempel `https://brand.example.com`, legger du til den adressen én gang. Du trenger versjon 0.6.0 eller nyere av utvidelsen.

1. Åpne organisasjonens Lolly i en fane.
2. Klikk på knappen **Lolly URL Screenshot** på verktøylinjen i nettleseren. Siden **Lolly workspaces** åpnes med adressen fylt ut.
3. Trykk på **Add workspace**. Chrome spør om utvidelsen kan få tilgang til nettstedet. Velg **Tillat**.
4. Last inn Lolly-fanen på nytt.

En adresse er nøyaktig: `https://brand.example.com` dekker ikke et underdomene eller en annen port. Bruk en `https://`-adresse. En ren `http://`-adresse virker bare for en server på din egen datamaskin, for eksempel `http://localhost:8787`.

Når du legger til en adresse, får nettstedet lov til å spørre. Hver forespørsel åpner fortsatt godkjenningsvinduet og trenger fortsatt sin egen **Approve once**. Trykk på **Fjern** på samme side for å hindre at en adresse spør. Da trekkes også Chromes tilgang til nettstedet tilbake.

<!--i:eti-user-check-->
## Hva skjer når Lolly spør

![Lolly-fanen ber om én side, og du trykker Approve once i utvidelsens godkjenningsvindu. En bakgrunnsfane åpnes, leser siden og lukkes. Så får Lolly-fanen resultatet.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly spør.** Et lite skript lar Lolly oppdage utvidelsen, så et skjermbilde eller en lesing av en side kan starte uten mer oppsett.
2. **Du godkjenner.** Utvidelsen åpner sitt eget vindu, **Approve page request**. Det viser nettstedet som spør, om det vil ha et skjermbilde eller innholdet på siden, og adressen til siden. Ingenting leses før du trykker på **Approve once**. **Avbryt**, eller å lukke vinduet, avslutter forespørselen.
3. **Chrome spør én gang per nettsted.** Første gang du godkjenner en forespørsel for et nettsted, spør Chrome også om utvidelsen kan få tilgang til det. Chrome beholder tilgangen når du har tillatt den, men hver senere forespørsel trenger fortsatt sin egen **Approve once**.
4. **Siden leses i en bakgrunnsfane.** Utvidelsen åpner siden i en bakgrunnsfane, tar bildet gjennom DevTools Protocol (den samme `Page.captureScreenshot` som skrivebordsappen bruker), lukker fanen og gir resultatet tilbake til Lolly-fanen som spurte.

::: details Slik lages en SVG av en side
For en **SVG** går utvidelsen gjennom siden og tar ikke et bilde av skjermen. Et skript som er pakket med utvidelsen, leser oppsettet på siden i bakgrunnsfanen og gjør siden om til former og tekst som konturer. Filen er skarp i alle størrelser, og alle deler kan redigeres. Bilder på siden forblir bilder. Det siden tegner med et lerret, en video eller en effekt SVG ikke kan uttrykke, kopieres fra et skjermbilde tatt i samme øyeblikk. Lolly sjekker resultatet mot det skjermbildet. Er de to for ulike, inneholder SVG-en skjermbildet i stedet.

For å tegne teksten som omriss med sidens egen skrifttype gir utvidelsen Lolly skriftfilene siden lastet inn. Chrome oppbevarer ikke skriftens byte der en utvidelse kan lese dem, så utvidelsen ber siden om hver skrift på nytt. Nettleseren svarer vanligvis fra bufferen sin, og sidens egen sikkerhetspolicy gjelder fortsatt for forespørselen.
:::

En godkjenning dekker én forespørsel og utløper etter 30 sekunder. Bare én forespørsel kan vente eller kjøre om gangen, og en godkjent forespørsel stopper etter 55 sekunder. Hvis Lolly-siden lukkes eller endres, eller målsiden flyttes til et annet nettsted, avbrytes forespørselen.

::: warning Opptak bruker nettleserøkten din
Siden lastes med nettleserøkten din, så en side du er logget inn på, kan vise private opplysninger i resultatet.
:::

Opptaket kjører i nettleseren din på nettverket ditt, så `localhost` og interne nettsteder fungerer. Opptaket lastes ikke opp. Den eneste nettverkstrafikken er at nettleseren laster siden du ba om og, for en SVG, sidens skriftfiler en gang til.

Mens et opptak kjører, kan du kort se banneret *«…started debugging this browser»* på den midlertidige fanen. Banneret kommer fra DevTools Protocol og forsvinner når opptaket er ferdig.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Lese et nettsted for Lolly Design System Setup

Kilden **Website** i Lolly Design System Setup starter et designsystem fra et nettsted du allerede har. I en Chromium-nettleser leser utvidelsen siden. I skrivebordsappen henter appen siden selv. I en nettleser uten utvidelse tilbys ikke Website-kortet.

- **Én adresse, én side.** Etter at du godkjenner, åpner utvidelsen siden i samme type bakgrunnsfane, leser den gjengitte markupen, stilarkteksten og noen ikon- og logobilder, og lukker så fanen. Utvidelsen følger ikke lenker eller gjennomsøker nettstedet.
- **Stilark som ligger andre steder** (et CDN eller en skrifttjeneste) hentes også, fordi de inneholder sidens farger og typografi. Forespørsler på tvers av opprinnelser sendes uten informasjonskapslene dine. Forespørsler til samme opprinnelse bruker informasjonskapslene dine, slik siden ville gjort.
- **Alt har grenser**, både antall stilark og bilder og antall byte, så en ondsinnet eller delvis ødelagt side returnerer ufullstendig materiale i stedet for å henge seg opp.
- **Tolkingen skjer på enheten din.** Bytene går rett tilbake til Lolly-fanen som spurte, og som gjør dem om til farger, typografi og logoer.

Å lime inn en adresse fyller bare ut feltet. Ingenting leses før du starter lesingen og trykker **Approve once**.

<!--i:eti-lock-->
## Tillatelser

`manifest.json` i utvidelsen lister fire tillatelser, pluss tilgang til nettsteder, som den ber om for ett nettsted om gangen. Den angir `minimum_chrome_version: 111`, og den gjeldende versjonen er 0.6.0.

| Tillatelse | Hva den brukes til | Når den gis |
|---|---|---|
| `debugger` | Styrer bakgrunnsfanen gjennom DevTools Protocol, som tar skjermbildet og, for en SVG, går gjennom siden. | Ved installasjon |
| `tabs` | Åpner den midlertidige bakgrunnsfanen og lukker den etterpå, og sjekker at verken Lolly-siden eller målsiden har flyttet seg siden du godkjente. | Ved installasjon |
| `scripting` | Kjører leseren for én side inne på nettstedet du oppga, for Website-kilden, og lar utvidelsen svare Lolly på arbeidsområdeadressene du legger til. | Ved installasjon |
| `storage` | Noterer ID-en til en fane den åpnet, bare i øktlageret, slik at fanen lukkes selv om nettleseren stanser utvidelsen midt i lesingen. Tømmes ved neste oppstart. Den beholder også arbeidsområdeadressene du legger til, bare på denne enheten. | Ved installasjon |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Tilgang til nettsteder, ikke gitt ved installasjon. Når du trykker på **Approve once**, ber utvidelsen Chrome om tilgang til det ene nettstedet i forespørselen. Når du legger til et arbeidsområde, ber den om tilgang til den adressen. | Første gang du godkjenner en forespørsel for det nettstedet eller legger til det arbeidsområdet, etter at Chrome har spurt deg |

Utvidelsen leser bare siden du godkjenner. Den leser eller sender ikke nettlesingsdataene dine.

<!--i:eti-help-->
## Feilsøking

- **Ser du fortsatt «Last ned utvidelsen»?** Last inn Lolly-fanen på nytt.
- **Skjer det ingenting på dette nettstedet?** Utvidelsen virker på `https://lolly.tools` og på arbeidsområdeadressene du har lagt til. Kjører du Lolly på egen server, [legger du til adressen](#use-the-extension-with-your-own-lolly) og laster inn fanen på nytt. Utviklingspakken godtar også `http://localhost:5173`.
- **Mislykkes et skjermbilde?** Sjekk at URL-en kan nås, og at den begynner med `http://` eller `https://`. Noen sider blokkerer automatiske skjermbilder. Hvis du trykket på **Avbryt**, lukket godkjenningsvinduet eller ventet lenger enn 30 sekunder, starter du på nytt.
