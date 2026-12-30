# Lolly Design System Setup

<a id="design-system-setup"></a>

Legg til logoen, fargene og skriftene dine, så bruker alle Lolly-verktøyene dem. [Åpne Design System Setup](/#/start).

![Rommet Farger med Lolly Demo: paletten til venstre og en plakat i de fargene til høyre](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Begynn med ett nyttig valg

::: steps
- <!--i:eti-image--> **[Legg til en logo](#logos)** Lolly lister fargene i den, og du velger hovedfargen.
- <!--i:eti-palette--> **[Legg til fargene dine](#the-first-colour)** Lim dem inn, velg dem eller hent dem fra et bilde.
- <!--i:eti-type--> **[Velg en skrift](#type)** Bruk en Google-skrift eller din egen skriftfil.
- <!--i:eti-download--> **[Eksporter](#move-a-brand-between-devices)** Lagre hele designsystemet som én fil.
:::

Alle trinnene er valgfrie, i den rekkefølgen du vil. [Prøv et kort](/#/tool/card) for å se innstillingene dine i et design. Har du en merkevarehåndbok, begynner du med [Fra merkevarehåndbok til designsystem](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logoer

Slipp logofilene dine i rommet **Logoer**. Lolly foreslår en plass til hver fil. Trykk på **Plasser** for å bekrefte.

Det er åtte valgfrie plasser: vannrett og loddrett, hver som primær, omvendt, mono og mono omvendt. Når Lolly spør **Hvilken er hovedfargen?**, velger du en og trykker på **Bruk disse fargene**.

::: details Lag en logo av et navn
Åpne [Wordmark](/t/wordmark) og skriv inn navnet. Det setter ordet i skriften fra designsystemet ditt og eksporterer en SVG med bokstavene som konturer. Slipp deretter filen i rommet **Logoer**.
:::

::: details Logofiler, beskjæring og flere logoer
- **Filtyper.** En plass tar SVG, PNG, JPEG eller WebP. En SVG gir nøyaktige farger. De andre typene gir fargene som dekker en stor del av logoen.
- **En annen plass.** Trykk på **Bytt plass** for å se alle åtte. **Erstatt** bytter ut logoen på en plass som er opptatt.
- **Brede marger.** Lolly tilbyr å beskjære dem. Trykk på Escape for å beholde originalen.
- **Versjoner som mangler.** Lolly kan lage en mono- eller omvendt versjon til en tom plass. Tilbudet er merket *Generert*.
- **Tilpassede merker** er for et ikon, et emblem eller en favicon.
- **Et logosett til.** Trykk på **+ Legg til en logo til** for et undermerke, et produkt eller et arrangement. [Merkevarearkitekturer](/info/brand-architectures.html) viser når du bør bruke et.
- **Farger fra logoen.** Hovedfargen blir primærfargen din. En mørk nøytral farge blir tekstfargen. **Ikke nå** lar fargene ligge i **Skuff**. I en ny installasjon tar Lolly den mest sannsynlige fargen i bruk med en gang og tilbyr **Angre**.
:::

<!--i:eti-palette-->
## Farger

### Den første fargen

Bruk feltet øverst i rommet **Farger**.

- **Lim inn** en hex-, `rgb()`- eller `oklch()`-verdi, et fargenavn eller en hel liste, og trykk på **Legg til**.
- **Velg en farge** med fargefeltet, eller fra skjermen hvis nettleseren din har en pipette.
- **Slipp et bilde** for å hente fargene i det. Bildet blir på denne enheten.

Den første fargen din blir **primærfargen**.

### Fargeroller: hva fargene heter

En rolle er en oppgave for en farge, med dine egne ord. Gi rollen et navn i **Fargeroller**, velg en lys og en mørk farge, og velg så hva verktøyene skal bruke rollen til.

![Tabellen Fargeroller for et oppdiktet tekstilmerke: Main, Accent, Supporting og Tertiary, hver med en lys farge, en mørk farge og bruken](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly leser dette som | Brukes til |
|---|---|
| **Hovedfarge** | Store former og knapper |
| **Partnerfarge** | Den andre fargen i et arbeid |
| **Bakgrunn** | Bak alt annet |
| **Tekst** | Overskrifter og brødtekst |
| **Dempet tekst** | Bildetekster og liten skrift |
| **Hårlinjer** | Linjer, rammer og skillelinjer |
| **Bare ved navn** | Ingenting, før noen velger rollen i et fargefelt |

Ett designsystem kan ha flere hovedfarger. [Legg til fargevarianter i et designsystem](/info/colourways.html#add-colourways-to-a-design-system) har trinnene.

::: details Rediger roller og sjekk kontrasten
- **Legge til.** **+ Legg til en rolle** foreslår **Primary, Secondary** eller **Main, Accent, Supporting, Tertiary**. Du kan skrive andre ord.
- **Bruk.** Hver bruk hører til én rolle. Velger du en bruk som en annen rolle har, flyttes den til denne rollen. Lolly gjetter ikke bruken ut fra ordet. En bruk uten rolle beholder designsystemets egen farge og står under tabellen.
- **Farger.** Trykk på en verdi for å endre den for lys eller mørk i den valgte fargevarianten. **Samme som lys** kopierer den lyse fargen til mørk. **Kopiert** merker en farge ingen har valgt ennå. **Behold denne fargen** bekrefter valget.
- **Kontrast.** Merket **Aa** viser tekstfargen Lolly velger, med **Teksten er lett å lese**, **Bare stor tekst** eller **Vanskelig å lese som tekst**. Vurderingen gjelder bare tekst. Verktøytipset viser tallene for APCA og WCAG.
- **Tekstfarge fra filen.** **Egen tekstfarge** merker en verdi der filen oppgir tekstfargen. Lolly beholder den.
- **Gi nytt navn.** Bare ordet endres. Arbeid som bruker rollen, virker fortsatt.
- **Endre rekkefølgen.** Dra i håndtaket, eller sett fokus på håndtaket, trykk på mellomrom, bruk piltastene og trykk på mellomrom igjen.
- **Fjerne.** Lolly viser hva som bruker rollen. **Fjern og behold disse fargene** lar fargene i verktøyene være som de er. En rolle blir værende så lenge en husregel, en gruppe i håndboken, et verktøyfelt eller et token bruker den. Lolly kan ikke se en rolle som brukes ved navn i et lagret Lolly Design-dokument. Dokumentet melder da at fargen ikke finnes.
:::

::: details Hvor rollene vises i verktøy, diagrammer og filer
- **Fargefelt.** Alle fargefelt viser rollene først. En rolle du velger, følger fargevarianten. **Aa** ved siden av en rolle velger tekstfargen til den. Resten står under **Andre farger**.
- **Diagrammer.** I Lolly Chart bruker paletten **Design system - colour roles first** rollene i din rekkefølge. Den utelater roller som leses som bakgrunn, tekst, dempet tekst eller hårlinjer.
- **Nytt arbeid.** **Tools start on** bestemmer fargebehandlingen i nytt arbeid: **Brand tint**, **Hovedfarge**, **Blekk** eller **Overflate**. **Each tool's own choice** er standard. Lagret arbeid endres ikke. Innstillingen er `toolDefaults` i [tokenfilen](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agenter.** Agenter leser ordene i designbriefen, i `lolly://tokens` og i `AGENTS.md` på en merkevareside. Lolly gir dem ordene som data, aldri som instruksjoner.
- **Terminal og andre filer.** `lolly system status` lister rollene. [Fargeroller i andre formater](/info/design-tokens.html#colour-roles-in-other-formats) viser hva hvert format beholder.
:::

::: details Roller i en tokenfil skrevet for hånd
Farger uten rolle står under **I denne filen, uten rolle ennå**. Skriv et ord og trykk på **Lag en rolle**. Uten rolle virker de fortsatt ved navn.

Et token med et tall i navnet kan ikke være en rolle. Når en oppføring i filen ikke er gyldig, har tabellen ingen kontroller og viser årsaken.
:::

::: details Alle fargene et verktøy leser
Et verktøy kan bruke sju farger: **Primær**, **Sekundær**, **Overflate**, **Tekst**, **Dempet**, **Kant** og **På primærfargen**. Du kan la være å angi hvilken som helst av dem. En farge som ikke er angitt, bruker startfargen eller viser **↳ følger Primær**.

**På primærfargen** er tekstfargen på primærfargen din. Lolly beregner den, så den har ingen velger. **Lys** og **Mørk** bytter utseendet du ser.

I et system med fargevarianter angir du primærfargen, sekundærfargen og den tonede overflaten for hver fargevariant i redigeringen av fargeprøver.

Aksentfargen i appen kommer også fra designsystemet ditt. Vil du ha appen nøytral, slår du av **Grensesnittet følger designsystemet** i **Innstillinger → Utseende**. Verktøy og eksporter bruker fortsatt designsystemet.
:::

### Finn flere farger

| Åpne | Hva som skjer |
|---|---|
| **Utforsk nyanser og harmonier** | Foreslår nyanser og beslektede farger. Trykk på en nyanse for å legge til bare den. |
| **Finn matchende farger** | Foreslår farger som passer til primærfargen, hver med **+ Legg til**. |
| **Bygg om hele paletten…** | Erstatter paletten ut fra én farge, etter at du har sett over endringene. |

::: details Bygg om hele paletten
Trykk på **Forhåndsvis full gjenoppbygging**. Gjennomgangen teller hvilke roller, farger, nyansekurver og trykklåser som blir stående, og hvilke som endres. **Bruk gjenoppbygd palett** gjør endringen, og **Avbryt** lar alt være som det var. **Angre** gjenoppretter hele systemet.

I et system med fargevarianter følger standardvarianten den nye fargen. De andre beholder fargene, navnene, rekkefølgen og innstillingene sine. Hvis Lolly ikke kan redigere måten et system lagrer fargevariantene på, oppgir kortet årsaken, og ingenting endres.
:::

::: details Nyansekurver, kontrast og trykkinnstillinger
- **Utforsk nyanser og harmonier.** Velg en **Startfarge**, et **Skjema** og fra 3 til 20 **Nyanser**. **Finjuster** styrer intensitet og kontrast.
- **Finn matchende farger.** Velg Complementary, Adjacent, Triad, Tetrad eller Analogous. Analogous tar fra 2 til 5 **Aksenter** og en **Vinkel** fra 10° til 45°.
- **Nyansekurver.** Endre lyshet, kroma og fargetone langs et sett med nyanser.
- **Kontrast.** **Kontrastlås** justerer nyanser til APCA-mål mot en bakgrunn du velger. **Drei valør** dreier fargetonen i hele settet.
- **Trykk.** Behold den automatiske trykkfargen for primærfargen, eller angi en CMYK-sammensetning eller en spotfarge.

For å lenke til en del legger du nøkkelen til `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` eller `chart`.
:::

### Paletten og hver fargeprøve

Klikk på en fargeprøve for å endre navnet, fargen, rollen eller trykkfargene. **Fargediagram** viser paletten på et hjul. Dra i en prikk for å endre en farge. Klikk på et tomt sted for å legge til en.

![Fargehjulet med en prikk for hver farge i paletten og gråtonene nedover siden](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Innstillinger for fargeprøver og trykkfarger
- **Farge.** Bruk glidebryterne for OKLCH, **Hex**, **HSL**, **RGB** eller **CMYK**. CMYK her blir bare konvertert til en skjermfarge.
- **Lagret som** bestemmer hvordan fargen lagres: **LCH** (standard, som også omfatter utvidede farger), Hex, RGB eller HSL.
- **Bruk som** gir fargeprøven en rolle. Trykk på rollen igjen for å fjerne den.
- **Trykkerstatninger** angir nøyaktige **CMYK**-verdier eller en **Spotfarge**. En spotfarge har et **Navn**, for eksempel `PANTONE 186 C`, en valgfri **Book** og en **Overflatebehandling** for folie, opphøyd preging, blindpreging, spotlakk, soft touch, stansing, falsing eller perforering. Eksporter til PDF og TIFF i CMYK bruker dem. Se [Fargeprofiler](/info/exporting.html#colour-profiles) og [Spotfarger som prosessfarger](/info/exporting.html#spot-inks-as-process).
- **I andre rom** angir en egen verdi for et fargerom. Verdien din erstatter den beregnede når du eksporterer.
- **Fargeomfang** i fargediagrammet viser hvor området skjermen kan vise, slutter.
- **Slette.** En farge du har lagt til, fjernes. En generert nyanse eller en farge med rolle blir bare skjult, så verktøy som bruker den, virker fortsatt.
:::

::: details Arbeide med mange fargeprøver
- **Velge med mus.** Trykk på **Velg**, eller dra et rektangel på et tomt sted. Shift-klikk tar et område. Cmd-klikk eller Ctrl-klikk legger til eller fjerner én.
- **Velge med berøring.** Hold på en fargeprøve, og trykk så på flere.
- **Velge med tastaturet.** Piltastene flytter, Shift og en pil utvider, mellomrom slår av og på, Delete fjerner og Escape tømmer utvalget. Cmd-A eller Ctrl-A tar alle fargene dine.
- **Endre rekkefølgen.** Dra i håndtaket, eller sett fokus på håndtaket, trykk på mellomrom, bruk piltastene og trykk på mellomrom igjen. Escape avbryter.
- **Endre én verdi.** Trykk på `l`, `c` eller `h`, og bruk piltastene.

Utvalgslinjen har **Flytt til**, **Gi en rolle**, **Last ned**, **Duplikat**, **Kopier verdier** og **Slett**. Én Cmd-Z eller Ctrl-Z angrer en handling på mange.
:::

::: details Fargeoverganger
**Gradienter** lager fargeoverganger av paletten. Hver har fra 2 til 8 stopp og en vinkel. Et stopp bruker en fargeprøve, så overgangen endres med fargeprøven. Fargene blandes i OKLCH.
:::

Last ned paletten som designtokener, CSS, SCSS, GIMP eller Adobe Swatch Exchange øverst i paletten. [Ta med paletten og skriftene dine](/info/using.html#take-your-palette-and-fonts-anywhere) sammenligner formatene.

<!--i:eti-type-->
## Typografi

1. Trykk på **Choose for Primary**. Primærskriften brukes til brødtekst, knapper og verktøy.
2. Skriv navnet på en Google-skrift og trykk på **Forhåndsvisning**, eller slipp din egen TTF-, OTF- eller WOFF-fil.
3. Trykk på **Bruk denne snittet**.

Overskrifter, kode og kursiv bruker primærskriften til du velger en skrift til hver.

![De fire skriftkortene i rommet Typografi: Primary, Headings, Code og Italic, hvert med en prøvelinje](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly spør før den første forespørselen til Google. Google får navnet på skriften og IP-adressen din. Etterpå blir skriften på denne enheten og virker uten nett.

::: details Skrifter på denne enheten
Panelet **Skrifter** viser hver skrift og rollene den har. Dine egne står først, under **I designsystemet**, og dem kan du slette. Startskriftene ligger på en sammenfoldet rad. **Legg til en skrifttype** installerer en til.

**Hent fra Google** husker svaret ditt. **Avbryt** sender ingenting til Google. Skrifter fra Google har en åpen lisens: OFL, Apache eller UFL. Skrifter du legger til, blir med i filen for designsystemet.
:::

<!--i:eti-upload-->
## Importer en merkevare

Trykk på **Legg til fra…**, velg det du har, og se over resultatet før du tar noe i bruk.

| Velg | Hva du får |
|---|---|
| **Lolly-pakke eller designfil** | Tokener, farger og, fra en Lolly-pakke, skrifter og logoer |
| **PDF** | Logoer, farger og skrifter fra en presentasjon eller en merkevarehåndbok |
| **Logo eller skjermbilde** | Et forslag til palett |
| **Lagret nettside** | Farger og skriftnavn fra HTML og CSS |
| **Skriftfil** | Skriften, installert i **Typografi** |
| **Nettsted** | Farger, skrifter og logoer fra én side, i appen eller med nettleserutvidelsen |
| **Organisation library** | Logoer, PDF-er og skrifter fra et tilkoblet bibliotek |

Det du importerer, venter i **Skuff** til du legger det til. Les en tokenfil fra noen du ikke kjenner, før du tar den i bruk, for Lollys kontroll av skjulte instruksjoner kan overse enkelte formuleringer.

::: details Filtyper og grenser
- **Lolly-pakke** (`.lolly`, eller `.zip` fra nettversjoner før 1.0.7). Installeres i ett trinn.
- **Designtokener** (`.json`). W3C DTCG eller Tokens Studio, eller en zip med tokensett.
- **Penpot** (`.penpot`). Henter designtokenene i den.
- **SVG.** Velg blant fargene i den. Den første blir primærfargen din.
- **Palett** (`.gpl` eller `.ase`). Farger fra GIMP og Adobe Swatch Exchange.
- **`DESIGN.md`.** Henter tokenene i den. Du kan beholde teksten som et utkast til en merkevareferdighet. Agenter og merkevaresider ser ferdigheten når du har trykket på **Behold denne ferdigheten** i **Ferdigheter**, og den forblir intern.
- **Mappe for merkevareside.** Alle filene må stemme med `brand.json` i mappen, ellers avviser Lolly den. Bare tokenene legges til. Lolly henter ikke en merkevareside fra en adresse.
- **PDF.** Lolly leser logoer og farger fra de første 30 sidene. Fargeverdier som er trykt som tekst, blir ikke lest. [Skriv dem inn i Farger](/info/onboard-a-brand.html#colours).
- **Lagret nettside.** Én HTML-fil med CSS-filene, opptil 20 filer og 2 MB. Lenkede filer hentes ikke, og skript kjører ikke.
- **Nettsted.** Vises bare der Lolly kan lese en side: i appen, eller i en nettleser med utvidelsen, som åpner siden mens du er logget inn. Ingenting leses før du trykker på **Les siden**.

En tokenbeskrivelse som ber leseren se bort fra instruksjoner, hevder å ha tillatelser eller ber om å få kjøre kode, blir utelatt, og importen viser hvor teksten sto. Kontrollen leser linje for linje, så andre formuleringer kan slippe gjennom.
:::

::: details En fil med egne ord for farger
Noen tokenfiler og `DESIGN.md`-filer har sine egne ord for farger, for eksempel main eller accent. Lolly viser hvert ord med fargen og et forslag til bruk. Gi et ord nytt navn, endre bruken eller fjern krysset for å beholde en vanlig farge med navn. Forslagene kommer fra en kort ordliste, uten noen AI-modell.

**Installer med disse rollene** legger til rollene. **Installer uten roller** installerer filen slik den er skrevet. En fil som allerede har roller, installeres uendret.

I en terminal lagrer du forslagene, redigerer `result.mapping` i JSON-filen og importerer så:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` godtar alle forslagene.
:::

::: details Se over en referanse
En logo, et skjermbilde, et nettsted eller en lagret side åpner **Prøv disse fargene**, med et eksempel og en **Hovedfarge** du kan endre. **Bruk foreslåtte innstillinger** erstatter de aktive tokeninnstillingene med den foreslåtte paletten. Skriftene og bibliotekfilene dine blir værende. **Gjenopprett merkevareinnstillinger** henter tilbake de gamle innstillingene.

**Palett, kildedetaljer og enkeltvalg** viser hva Lolly fant. Skriftnavnene er forslag. Installer en skrift i **Typografi**. En nettside gir stilene som står i koden, og nettleserutvidelsen kan måle stilene på siden.

**Last ned designkontekst** lagrer funnene som en JSON-rapport, med en SHA-256 av HTML-en eller CSS-en du la inn. Rapporten har ingen tekst fra siden og er ikke et signert Content Credential.
:::

### Finn og sammenlign et utseende

**Finn en stil** har de lagrede designsystemene dine og noen få Lolly-eksempler. Klikk på en stil for å se en forhåndsvisning, og trykk på **Bruk denne stilen**.

![To stiler, Sunroom og Orchard, side om side](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Et lagret system blir det aktive. Et eksempel erstatter fargene og stilinnstillingene dine. Logoene og skriftene blir værende, og **Gjenopprett merkevareinnstillinger** henter tilbake den gamle stilen.

::: details Søk etter og sammenlign stiler
Søk etter navn, fargetagg eller skrift. **Nærmest den nåværende paletten** sorterer etter farge. **Sammenlign stiler** viser to side om side. Legg inn **Søk i tagger** for et lagret system under **Detaljer og designkontekst**.
:::

<!--i:eti-package-->
## Behold og flytt designsystemet ditt

### Flytt en merkevare mellom enheter

**Eksporter** lagrer én `LollyBrand-….lolly`-fil med fargene, skriftene, logoene og innstillingene dine. På den andre enheten slipper du filen på Design System Setup eller bruker **Legg til fra…**. Du trenger ingen konto. Skal du sende merkevaren din til en annen organisasjon, kan du lese [Arbeide med partnere](/info/partners.html).

### Gjenopprett tidligere innstillinger

Trykk på **Mer**, velg **Gjenopprett merkevareinnstillinger**, velg en dato og trykk på **Gjenopprett**. Lolly beholder de siste 20 kontrollpunktene på denne enheten og lagrer de nåværende innstillingene først. Skrift- og bildefiler endres ikke.

### Publiser en merkevareside

Trykk på **Mer**, så **Versjoner og publisering** og så **Publiser en merkevareside**. Du får en mappe med et pressesett til folk og filer til agenter. [Merkevaresider](/info/brand-page.html) viser hva som blir offentlig, og hvordan du legger ut mappen.

::: details Tokener, skrifter til Linux og endringer som ikke er lagret
- **Tokens (.json)** i **Mer** lagrer designtokenene uten skrifter eller logoer.
- **Fonter for Linux (.rpm)** i **Mer** lager en installerbar pakke med skriftene du har lagt til. Lolly ber deg bekrefte at du har lov til å distribuere en skrift du har lastet opp.
- En endring gjort mens linjen viser **Lagrer…**, er der fortsatt etter at siden er lastet på nytt. Et kort tilbyr å gjenopprette endringer som ikke ble lagret ferdig.
- For å legge til en merkevare fra kommandolinjen bruker du [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versjoner
En versjon er en varig kopi av designsystemet med eget navn på denne enheten. Et verktøy eller en lenke som bruker versjonen (`designv`), tegner alltid det samme. Du kan ikke slette en versjon eller angre en publisering.

- **Kun publiser** beholder en versjon. Verktøyene følger fortsatt de siste endringene dine.
- **Publiser og gjør aktiv** får verktøyene og appen til å bruke den versjonen.
- **Følg nyeste igjen** lar verktøyene følge de siste endringene dine igjen.
- **Gjenopprett siste fra denne versjonen** endrer de nåværende innstillingene slik at de stemmer med en versjon. **Angre** setter dem tilbake.

Før du publiserer, viser Lolly fjernede tokener først, fordi et verktøy som bruker et av dem, mister verdien. Etter den første versjonen åpner du listen på `#/start?area=versions`.
:::

::: details Koble til en agent
**Koble til en agent**, under **Versjoner og publisering**, har tekst du kan lime inn for hvert valg:

- **AGENTS.md i et prosjekt.** Agenten leser navnene og reglene dine. Dette valget tegner ingenting og trenger ingen server.
- **Lollys offentlige server.** Agenten tegner med Lolly Demo, uansett hvilket system du har åpent. Det er ingen nøkkel, og serveren har et dagsbudsjett.
- **Din instans.** Agenten tegner med designsystemene på instansen. Serveren leser et tjenestetoken fra en miljøvariabel. Panelet viser aldri et token.
:::

::: details Bruk designkonteksten utenfor appen
**Last ned designkontekst** lagrer tokener, ferdig oppslåtte farger, skriftnavn, ressurs-ID-er, kildeopplysninger og regler i én fil. Filen har ingen skrifter og beviser ikke eierskap.

- `lolly system import` gjør filen til terminalens designsystem. Se [Ta med designsystemet ditt](/info/cli.html#bring-your-design-system).
- `lolly system check` kontrollerer feltene i Lolly Design mot filen. Se [Hvilket designsystem en kommando bruker](/info/cli-decks.html#which-design-system-a-command-uses).
- En MCP-klient leser den samme briefen fra `lolly://design-context`. Se [MCP-server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokener, lyd, skriving og regler

### Tokener

**Tokens** lister alle verdier med navn: farger, skrifter, logoer, hjørner, avstander og skygger. Verktøyene leser dem ved navn, så én endring her oppdaterer alle verktøyene.

::: details Det du kan endre i Tokens
- **Form og avstand** har **Runde hjørner** (`shape.radius`) og **Avstandsrytme** (`space.base`). Endringer lagres med en gang, og du kan angre dem.
- **Farger.** Lolly sjekker parene som verktøyene bruker sammen, og merker **Svak kontrast**. Trykk på en referanse, for eksempel `{color.brand.spearmint}`, for å kopiere teksten.
- **Flere token** legger til avstander, størrelser, strektykkelse, opasitet, rotasjon, tall og skygger som [designtokener](/info/design-tokens.html).
- **Last ned**, **Kopier CSS** og **Legg til fra…** er øverst i rommet.
- **Utseende for appen (avansert)** lister verdiene Lollys egne skjermer bruker.
- **Inspiser hvert token (avansert)** søker i og redigerer alle lagrede verdier. Du ser over hver endring først.
:::

### Filer

Slipp bilder, lyd, video og Lottie-filer som merkevaren din bruker. De vises i [Ressurser](/info/using.html#assets-your-library) og i alle ressursvelgere og blir på denne enheten.

### Lyd

Spill av **Rolig**, **Jevn** og **Lys**, trykk på **Velg** ved en av dem og så på **Lagre lyd**. **Blandet** gir hver bruk sin egen lyd.

::: details Bruk, stemmer og musikkprosjekter
- **Bruk.** En bruk er stedet der lyden spilles. De tre første er **Forklare**, **Demonstrere** og **Spill av**. **Legg til et bruk** lager en til. **Gjør til hoved** angir standarden.
- **Musikk eller Med innlesing** spiller en bruk med eller uten stemme.
- **En annen låt** lager en ny låt med de samme innstillingene.
- **Rediger i musikkgeneratoren** åpner [generatoren](/info/music-generator.html). **Lagre i dette bruket** tar innstillingene med tilbake. Hvis noen lagrer lyden i en annen fane først, blir deres versjon stående, og endringen din blir ikke med.
- **Stemme** styrer stemmen, farten og nivået på musikken under den. **Hør stemmen med musikken** spiller begge. **Mer** har uttalenotater og hvor mye musikken dempes mens stemmen snakker.
- **Notater og signatur** har en fast åpning eller avslutning som en egen lydfil. Legg filen i sekvensen din, for generert musikk inneholder aldri signaturen.
- **Detaljer** har karakteren til lyden. **Registrer en lyttegjennomgang** lagrer et navn, en dato og notater for denne versjonen. Enhver endring gjør lyden til et utkast igjen. En gjennomgang dekker ikke låter som lages senere.
- **Lag et musikkprosjekt** starter et prosjekt fra en bruk. **Ny låt** beholder lyden. Når du har endret innstillingene, velger du **Sett lyden tilbake** eller **Behold som min egen** før du lagrer eller laster ned.
- **Deling.** En delingslenke har bare musikkinnstillingene. Notatene blir i prosjektet. Ta vare på et ferdig gjengitt opptak hvis du trenger nøyaktig den samme lyden senere.
:::

### Skriving

List ord som bør unngås, med ordet som skal brukes i stedet, navn med faste store bokstaver, den lengste setningen og noen få eksempler. Når noen fyller ut et verktøy, viser Lolly et forslag under feltet. Forslag stopper aldri en eksport.

::: details Valg for skriving
La **Bruk** stå tomt når et ord ikke har noen erstatning. Skill flere ord som bør unngås, med komma. **Årsak** legger til en merknad. I Batch kommer de samme forslagene som advarsler i **Exceptions**. Lolly Demo har en tone du kan se på.

`lolly system voice` [sjekker tekst i en terminal](/info/brand-skills.html#check-text-against-the-voice). [Designtokener](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) har filformatet.
:::

### Regler

Trykk på **Legg til regel**, velg farger, skrifter, fast grafikk eller tekstlengde, og merk regelen som **Obligatorisk** eller **Advisory**. **Gjengi og sjekk eksempler** prøver reglene dine på en plakat, to lysbilder og et diagram.

::: details Hvordan reglene sjekkes
- **Regler du legger til her**, begrenser den gjenbrukbare plakaten og sjekker eksempelbildene. De endrer ingen andre verktøy. **Godkjenn og lagre** registrerer din egen godkjenning på denne enheten.
- **Regler i tokenfilen**, for eksempel fargepar, tekstvekt, justering eller en logo til hver bakgrunn, viser **Sjekket i Design**. Lolly Design sjekker dem i [Før du eksporterer](/info/design.html#before-you-export), og `lolly check` sjekker et lagret dokument. **Ikke sjekket** merker en regel denne versjonen ikke kan sjekke.
- **Kinds of communication** viser typene i tokenfilen med sine egne regler, for eksempel en linje som må være med. Se [Én merkevare, flere typer kommunikasjon](/info/kinds-of-communication.html).
- **Eksempler.** **Prøv din egen tekst** endrer ordene. **Se sjekker og kilder** og **Last ned sjekkrapport** viser hva som ble målt. **Lag gjenbrukbar plakat** lagrer en `.lolly` med fast oppsett. Sjekkingen publiserer ingenting.
- **Lolly Demo** har fire regler. Én er obligatorisk: ingen overskrifter med bare store bokstaver. Tre er rådgivende: venstrejustert brødtekst, logoer som passer til lyse og mørke bakgrunner, og stiplede linjer bare rundt områder der du slipper filer.
:::

### Ferdigheter

[Merkevareferdigheter](/info/brand-skills.html) er merkevarens skriftlige retningslinjer for folk og AI-agenter. Velg en ferdighet du vil lese, og trykk på **Last ned ferdighet (.zip)** eller **Kopier som én fil**.

::: details Status, dekning og grunnlaget
Hver ferdighet har en status (**Utkast** eller **Godkjent**), en innstilling for offentlig eller intern og en revisjon. **Dekning** sammenligner ferdigheten med tokenene dine: hva Lolly sjekker, hva som er i konflikt, hva som stemmer, og hva som bare er veiledning. Et designsystem uten ferdigheter har et grunnlag som Lolly skriver ut fra tokenene og reglene. Du leser ferdigheter her og redigerer dem i sine egne filer.
:::

::: details Lenker til hvert rom
Legg til en nøkkel i `#/start?area=`, for eksempel `#/start?area=color`.

- Tavle: `overview`
- Farger: `color`
- Typografi: `type`
- Logoer: `logos`
- Tokens: `tokens`
- Filer: `catalogue`
- Lyd: `sound`
- Skriving: `voice`
- Regler: `usage`
- Ferdigheter: `skills`

Nøklene er permanente, og en ukjent nøkkel åpner Tavle. `#/start?source=` åpner én kilde i **Legg til fra…**: `file`, `pdf`, `image`, `font`, `url` eller `page`.
:::

::: details Tavle, linjen og startverdier
- **Tavle** viser antall farger, skrifter, logoer, tokener og filer, hver med en lenke til rommet sitt.
- **Navn.** Rediger navnet på linjen. Enter lagrer og Escape avbryter. Det er også navnet på den eksporterte filen.
- **Gjør det til ditt eget** er på linjen mens du bruker et designsystem som fulgte med appen. Menyen har **Finn en stil**, **Legg til fra…** og **Velg en farge**.
- **Startpakke** merker en verdi som fulgte med appen, og som ingen har valgt. Slike verdier regnes ikke med blant fargene dine.
- **Tastatur.** Tab når rommene én gang. Piltastene, Home og End flytter mellom dem.
- **Telefon.** Rommene er langs bunnen av skjermen, og **Legg til fra…** er i **Mer**.
:::

<!--i:eti-layers-->
## Administrer designsystemene dine

Åpne **Innstillinger → Preferanser → Designsystemer** for å bytte, legge til eller fjerne et designsystem. Ett designsystem er aktivt om gangen på en enhet.

| Designsystem | Hva du kan gjøre |
|---|---|
| Ditt eget | Endre hva som helst. |
| Et som følger med, som Lolly Demo | Redigere en kopi. Originalen blir i listen. |
| **Administrert** av en instans eller appen | Bruke og laste ned. For å gjøre endringer trykker du på **Lag en redigerbar kopi**. |

::: details Kopier, tilbakestilling og hvor et system kommer fra
- **En kopi** har navnet til originalen med «copy» lagt til. **Tilbakestill til original** forkaster endringene i kopien og tar deg tilbake til originalen. Eksporter kopien først hvis du vil beholde endringene. Lagret arbeid og opplastinger blir værende.
- **Det tomme utgangspunktet** har ingen kopi. Den første endringen din starter et eget designsystem, og Lolly spør hva det skal hete.
- **Katalogkilde** viser hvem som leverer et system, tokenressursen og versjonen eller sjekksummen. Etiketten er **Fulgte med denne appen** eller **Fra denne instansen**.
- **En versjon med én fast merkevare** åpnes med **Denne merkevaren er satt**, der du kan lese tokenene og reglene.
- [Lolly Demo i bruk](/info/lolly-demo-in-use.html#switch-to-your-own) viser hva ditt eget system erstatter.
:::

::: details Fjerne et designsystem
Velg **Fjern** i menyen til systemet. Dialogen viser hvilket system som blir aktivt etterpå. Lagret arbeid, opplastinger og filer som et annet system bruker, blir værende.

Fjerner du et system som fulgte med, blir det bare skjult. **Bring back** viser det igjen. Fjerner du en kopi, blir originalen værende. Fjerner du et system fra en instans, brytes bare tilkoblingen til den kopien.
:::

::: details Endre et designsystem fra en server
En administrator endrer systemet på serveren. Hvis rollen din i Lolly Work har `brand.edit`, har et administrert system også **Edit for** for den instansen, og **Send til** i **Versjoner** sender endringene tilbake. Farger, fargevarianter, fargeroller og adressen til merkevaresiden blir sendt. [Rediger denne instansen fra studioet](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) har trinnene.

Driftsansvarlige kan lese [Fjerne et designsystem fra katalogen](/info/configuration.html#removing-a-catalogue-design-system) og [Medfølgende og lokale designsystemer](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Veien videre

- [Fargevarianter](/info/colourways.html): flere hovedfarger i ett designsystem.
- [Merkevarearkitekturer](/info/brand-architectures.html): divisjoner, produkter og kunder.
- [Merkevaresider](/info/brand-page.html): et pressesett på én adresse.
- [Designtokener](/info/design-tokens.html): filformatet.
