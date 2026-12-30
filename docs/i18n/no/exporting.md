# Eksporter en fil

Trykk på **Eksporter**, velg et format og trykk på **Last ned**. Lolly lager filen på enheten din.

![En plakat med et gatekart over Brisbane i fargevarianten Beach, med eksportpanelet åpent ved siden av: filnavn, format, størrelse og en oppføring om fargevarianten](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Eksporter i fire trinn

::: steps
- <!--i:eti-upload--> **Trykk på Eksporter** Det er venstre halvdel av knappen **Eksporter | Lagre**. På telefonen er det knappen **Eksporter**.
- <!--i:eti-file--> **[Velg et format](#pick-a-format)** Menyen er ved siden av filnavnet.
- <!--i:eti-crop--> **[Angi størrelsen](#size-and-print-units)** Bruk piksler til en skjerm og millimeter til trykk.
- <!--i:eti-download--> **Trykk på Last ned** Deretter [finner du filen](/info/find-your-work.html#find-a-file-you-downloaded) blant nedlastingene dine.
:::

Åpne en av disse og eksporter en kopi.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Velg et format

| Til | Velg |
|---|---|
| En skjerm, en melding eller et lysbilde | **PNG** |
| En side eller noe annet du skriver ut | **PDF** |
| En logo som må være skarp i alle størrelser | **SVG** |

::: figure exporting-format-chooser
Formater for hver type bruk.
:::

::: details Alle formatene og hva de er til
- **PNG**, **JPG**: et bilde til alle apper. JPG-filer er mindre, og PNG har ikke noe kvalitetstap
- **WebP**, **AVIF**: et mindre bilde til et nettsted
- **SVG**: en logo eller tegning i alle størrelser. En effekt som SVG ikke kan tegne, legges inn som et bilde
- **EMF**: en tegning til PowerPoint, Word eller Google Drawings, med tekst du kan redigere
- **EPS**, **EPS (CMYK)**: en tegning til Illustrator eller et trykkeri
- **DXF**: skjærelinjer til en laserkutter, vinylkutter eller CNC-maskin
- **PDF**: en side som skrives ut i sin virkelige størrelse
- **Print PDF**, **Print TIFF**: CMYK-filer til trykkeriet
- **PowerPoint**, **Word**, **OpenDocument**: lysbilder og dokumenter som andre kan redigere
- **Penpot**, **InDesign IDML (static subset)**: et oppsett du kan åpne i Penpot eller InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Animert WebP**: et levende bilde uten lyd
- **Animated SVG**: en animert tegning som går i løkke i alle størrelser (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: en tidslinje fra Lolly Design til Lottie-verktøy eller Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: lyd uten bilde
- **SRT**, **VTT**: teksting til en videospiller
- **TTML**, **SCC**: [teksting for kringkasting](#broadcast-captions)
- **HTML**: en e-post, en e-postsignatur, en nettside eller en animasjon som spilles i en nettleser
- **MD**, **TXT**: ren tekst
- **ICS**, **VCF**: en kalenderhendelse eller et kontaktkort
- **CSV**, **JSON**: data du kan bruke igjen
- **SCORM (LMS)**: [et opplæringskurs](#scorm-course-packages)
- **ICO**: en favicon eller et appikon i flere størrelser
- **ZIP**: flere filer samlet, for eksempel en [e-post med bildene sine](/info/create/email.html)

[Alle formater Lolly kan åpne og lage](/info/formats.html) har et kort for hvert av dem.
:::

::: details Tekst på et annet språk
Når en skrift i designsystemet har bokstavene, tegner SVG og PDF dem som konturer. Når ingen skrift har dem, bruker Lolly en [reserveskrift](/info/fallback-fonts.html), og eksportpanelet viser hvilken.

Tekst som ingen skrift dekker, blir et bilde i en PDF, EPS eller WMF, og ingen kan markere eller søke etter ordene. I en SVG blir ordene stående som levende tekst. Eksportpanelet lister skriftsystemene. Legg til en skrift med de bokstavene for å beholde ordene som vektortekst.
:::

::: details Et verktøy inne i et design
En bildeboks i Lolly Design kan vise et annet verktøy, for eksempel et diagram. Diagrammet forblir vektor i SVG og PDF og blir piksler i PNG, JPG og WebP. Filer i HTML, Markdown og TXT utelater verktøyet i boksen.
:::

### Gjennomsiktighet

Kryss av for **Transparent background** i eksportpanelet. PNG, WebP, AVIF, SVG, APNG og Animert WebP beholder gjennomsiktigheten, og GIF får en hard kant. JPG og PDF har alltid en bakgrunn.

<!--i:eti-crop-->
## Størrelse og trykkenheter

Angi bredden, høyden og enheten. I `mm`, `cm`, `in`, `pt` eller `pc` angir du også **DPI**, som starter på 300. Dette er en A4-side:

![Dimensjonsraden satt til 210 ganger 297 mm, med DPI-feltet synlig fordi enheten er fysisk](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Vil du ha et bilde med flere detaljer, bruker du større bredde og høyde eller høyere DPI.

::: details Hva hvert format gjør med en trykkstørrelse
- **PDF:** en side i nøyaktig den størrelsen.
- **PNG, JPG, WebP og TIFF:** pikslene for den størrelsen med DPI-verdien du har angitt, og oppløsningen lagret i filen.
- **SVG:** trykkenheten, med en viewBox i piksler.

Et verktøy uten størrelsesfelt eksporterer i sin egen pikselstørrelse.
:::

<!--i:eti-stamp-->
## Trykk

En kontorskriver trenger en **PDF**. Et trykkeri trenger en **Print PDF**, som er CMYK. Kryss av for **Marks & bleed** for å legge til utfall, skjæremerker og en fargestripe, og angi utfallet i millimeter.

::: details Trykkprofiler, svart trykkfarge og merker
**Profil** angir trykkstandarden. Standardvalget er **Coated FOGRA39**, og FOGRA51, SWOP og GRACoL er i den samme menyen. En farge i designsystemet med egne CMYK-verdier beholder dem. Andre farger konverteres gjennom Lollys FOGRA39-profil, eller gjennom din egen profil når du velger **Embed**-raden for den. FOGRA51, SWOP og GRACoL bruker en standardkonvertering.

Gråtoner og svart trykkes bare på den svarte platen, så liten skrift blir ren. Svart skrift overtrykker fargen under, så en liten forskyvning i trykkpressen etterlater ingen hvit kant.

**Print TIFF** er CMYK-piksler til et trykkeri som ber om en TIFF. Print TIFF og **EPS (CMYK)** bruker den samme trykkprofilen.

**Stempeldetaljer** trykker datoen, verktøyet og navnet ditt i margen. Et navn med bokstaver margskriften ikke har, for eksempel arabiske eller kinesiske, tegnes som et bilde.
:::

::: details PDF-er med flere sider og notatutdeling
Booklet og lignende verktøy lager en PDF med en forside, så mange sider som innholdet trenger, og en bakside, i A4, US Letter eller A5. Disse filene er RGB og har ingen skjære- eller utfallsmerker. I Lolly Design krysser du av for **Notatutdeling** for å få en stående side for hvert lysbilde med talenotatene.
:::

::: details Spotfarger som prosessfarger
Et designsystem kan gi en farge en spotfarge, for eksempel fra Pantone eller HLC. **Print PDF** trykker da fargen på en egen plate. I Lolly Demo har alle fargene en spotfarge unntatt Sugar, Daylight og Void.

Trenger du en firefargefil, krysser du av for **Skriv ut spotfarger som prosess** på **Profil**-kortet. Hver spotfarge trykkes da med cyan, magenta, gult og svart, med CMYK-verdiene fra designsystemet. En farge uten CMYK-verdier konverteres gjennom trykkprofilen. Valget er av som standard. Det vises bare for **Print PDF**, og bare når designsystemet har en spotfarge.

En overflatebehandling, for eksempel folie, opphøyd preging, spotlakk eller stansing, beholder sin egen plate også når du har krysset av.

**Print TIFF** og **EPS (CMYK)** har ingen spotplater, så alle fargene trykkes som prosessfarger. En overflatebehandling trykkes i de filene som en svart form, og kortet **Før du eksporterer** melder en feil.

I en lenke bruker du `_spots=process`. På kommandolinjen bruker du `--spots=process`. [Mer om _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details En overflatebehandling laget av grafikken
Kortet **Overflatebehandling** legger til en plate for folie, spot-UV, opphøyd preging, blindpreging eller soft touch i **Print PDF**. Velg behandlingen, og så hele grafikken, de lyse områdene, de mørke områdene eller én farge. **Terskel** angir lysheten der platen begynner, fra 0 (svart) til 100 (hvitt). For én farge tar en høyere terskel med flere lignende farger.

Grafikken trykkes uendret, og platen overtrykker. Et trykkeri som ikke kan bruke platen, ser heldekkende svart i stedet. Platen går ut i utfallet og utelater gjennomsiktige deler av grafikken. Når ingen del av grafikken passer, har filen ingen plate for overflatebehandling.

Kortet starter på **Ingen**. Et designsystem kan også merke en farge som en overflatebehandling, og én fil kan ha begge deler. Verktøyet Finish Preview viser en overflatebehandling på et bilde før du bestiller trykket.

I en lenke bruker du `_finish=foil:dark:50`. [Trykkeklar fil](/info/url-export.html#print-ready-output) har alle valgene.
:::

::: details Kontroller før og etter eksport
**Før du eksporterer** er et kort nederst i panelet. Det viser størrelsen og utfallet, fargedekningen, antall plater og antall sider. Det stopper aldri en eksport. Lolly Design viser alltid kortet, med [sine egne sjekker](/info/design.html#before-you-export). For trykkontrollene slår du på **Preflight for trykk** i **Innstillinger → Flere alternativer**. De er av som standard, og en Lolly Work-installasjon kan slå dem på for medlemmene sine.

**Etter at du har eksportert**, leser Lolly den ferdige filen og sammenligner den med valgene dine: format, størrelse, lengde, gjennomsiktighet, CMYK, HDR, Content Credentials og passord. Panelet lister hvert avvik. Kommandolinjen skriver hele listen med [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [teller platene og sjekker en trykkjobb](/info/cli-automation.html#preflight-an-export-lolly-preflight) i en terminal.
:::

::: details Tilgjengelighetssjekker for PDF fra kommandolinjen
For en PDF lister `--export-report` også 32 tilgjengelighetssjekker. Resultatet er bestått, ikke bestått, ikke aktuelt eller må vurderes av en person. Seks sjekker må alltid vurderes av en person: leserekkefølge, fargekontrast, blinking, skript, tidsgrenser og gjentatte lenker.

Listen viser ikke at en PDF oppfyller PDF/UA, eller at folk kan bruke den med hjelpemidler. Test filen med en skjermleser. En fil som krever passord, står oppført som ikke sjekket. For å sjekke en PDF du har fått, slipper du filen i [Lolly Verify](/#/verify).
:::

::: details Kostnad fra en prisliste
Et kostnadskort kan regne ut prisen på en trykkjobb fra en **prisliste**, en JSON-fil med priser fra trykkeriet ditt. Appen har ingen knapp for å laste den inn. Den kommer fra katalogen til en installasjon, eller fra en valgfri utvidelse som den som drifter Lolly selv, slår på. Uten prisliste vises ingen pris. På kommandolinjen bruker du `--rate-card=<file.json>`.

Hver linje er prisen fra trykkeriet ganget med et antall fra Lolly, for eksempel `4 plate × €35.00`. Summen viser hvem som har gitt ut prisene, og datoen på dem.

- Når en linje ikke har noen pris, er det **ingen sum**.
- Når et antall er et maksimum, viser delsummen **inntil**.
- Når prisene har gått ut, ser du bare antall til du trykker på **Bruk disse prisene likevel**.
- Når du åpner en **lenke**, er prisene skjult til du ber om dem på den enheten.

Kortet er ikke en del av filen, og bare trykkeriet ditt kan gi et pristilbud.
:::

<!--i:eti-pen-->
## Filer som kan redigeres videre andre steder

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda og andre verktøy eksporterer PowerPoint, med ett lysbilde for hver side. En kollega kan redigere teksten og formene og ta ut bildene.

![Eksportpanelet med PowerPoint valgt: ett lysbilde per side, tekst og former beholdes redigerbare](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Det som fortsatt kan redigeres i PowerPoint
- **Tekst** blir tekstbokser med samme skrift, størrelse, farge, vekt og justering.
- **Logoer og ikoner** er SVG-bilder. I PowerPoint velger du **Convert to Shape** for å redigere et av dem.
- **Bilder** forblir egne bilder i full oppløsning. Et beskåret bilde beholder den skjulte delen. Et filter eller en blanding blir en del av bildet.
- **Bakgrunner, rammer og linjer** blir former. Sirkler, ellipser og pilleformer fra Lolly Design forblir former.

Oppsettet er omtrentlig. Et komplekst filter eller en kompleks maske blir et bilde. Alle lysbildene får størrelsen til den første siden.

Skal du ta en presentasjon inn i Lolly, kan du lese [Gi en presentasjon ny profil](/info/rebrand.html) eller [Importer et design](/info/design-import.html).
:::

::: details Penpot
De fleste verktøyene som eksporterer SVG, eksporterer også en **Penpot**-fil (`.penpot`). I Penpot velger du et prosjekt og **Import**. Kobler du Penpot til Lolly, importerer **Send til Penpot** filen for deg.

- Tekst, former, baner, fargeoverganger og bilder kan fortsatt redigeres.
- En farge eller skrift fra designsystemet ditt er et koblet token. Endrer du tokenet, endres alle former som bruker det.
- Hele designet er en komponent i Assets-panelet.
- En kompleks illustrasjon eller et levende lerret blir et bilde.

Hver ramme fra Lolly Design blir et tegnebrett. Fargene, skriftstilene og tokenene i designsystemet blir også med. Vil du ha et endret token tilbake, importerer du filen i [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument og InDesign
**Lolly Doc Studio** eksporterer **Word** (DOCX) og **OpenDocument** (ODT) med avsnitt og overskrifter du kan redigere. Word-filen bruker skriftene og tekstfargen i designsystemet og sidestørrelsen du velger.

**Lolly Design** eksporterer **InDesign IDML (static subset)**: tekst, rektangler, ovaler og PNG- eller JPEG-bilder, med ett oppslag for hvert tegnebrett. I InDesign sjekker du bildekoblingene, skriftene og linjedelingen. Effekter, animasjon, sammensatte tekster og former som ikke støttes, stopper eksporten, og en rapport lister dem. Til ferdig grafikk sender du en PDF.
:::

::: details Tidslinjer: dotLottie og Premiere
Fra en tidslinje i Lolly Design lager **dotLottie** en animasjon du kan redigere i Lottie-verktøy. [Lottie-animasjoner](/info/sequence-editor.html#lottie-animations) lister hva filen beholder. **Premiere XML + media** pakker klippene og originalmediene deres for Premiere. Se [Utveksling av XML med Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (kurspakker)
Slå på **Opplæring og kurs** i **Innstillinger → Flere alternativer**. Velg så **Eksporter kurs** i et verktøy, eller for en mappe eller et utvalg i Prosjekter. I Lolly Design velger du **SCORM (LMS)** og trykker på **Last ned**.

1. Sjekk innholdet og rekkefølgen.
2. Velg stillbilder, video, lyd eller en nedlasting for hver kilde, og legg til leksjonstekst og beskrivelser.
3. Forhåndsvis kurset.
4. Velg nettsted, SCORM 1.2, SCORM 2004 4th Edition eller et eksperimentelt xAPI-mål, og last ned ZIP-filen.

Deltakerne må bekrefte hver obligatorisk leksjon og velge å fullføre. Pakken trenger ingen Lolly-konto. Legg en ZIP for nettsted på en webvert, eller importer en LMS-ZIP uendret, og test den der før du deler kurset. [Lag et kurs](/info/training-creators.html) har hele veiledningen.
:::

### DXF (skjærefiler)

Laserkuttere, vinylkuttere og CNC-maskiner leser DXF. Et design fra Street Map består bare av streker, så hver vei blir en skjærebane.

::: showcase
![En Street Map-gjengivelse av Paris i blekk på kremfarget bakgrunn - ren strekgrafikk, så hver strek bevares på veien til en skjæremaskin](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris som sju skjærebaner.
:::

::: details Det en DXF-fil utelater
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map og Wordmark eksporterer DXF i formatet AutoCAD R12, med konturer i millimeter. Tekst blir konturer. Hver farge blir den nærmeste fargen i AutoCAD Color Index, som ofte bestemmer hva kutteren gjør.

Et foto eller et område med filter har ingen skjærebane, så eksporten utelater området og advarer deg. Bruk SVG eller PDF for å beholde bilder. Tekst som ingen skrift dekker, heller ikke en [reserveskrift](/info/fallback-fonts.html), stopper eksporten med en melding som siterer teksten.
:::

<!--i:eti-film-->
## Bevegelse og lyd

### Video

Velg **MP4** eller **WebM**, og angi **Varighet**. **Start etter** venter et øyeblikk før opptaket, slik at skrifter og animasjoner er på plass.

![Tidsinnstillingene for en animert eksport: Start after, Duration, Motion blur med Shutter angle og Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

For en presentasjon åpner du menyen Presenter i Lolly Design og velger **Eksporter lysbilder som video**.

::: details Kvalitet, kodeker, teksting og musikk
- **Kvalitet** har Mindre fil, Balansert og Best kvalitet. **Avansert** har **Kodek**, **Bildefrekvens**, **Ratemodus** og **Enkoder**.
- **Bevegelsesuskarphet** (Av, Utkastkvalitet, Standard eller Høy) gjør raske bevegelser uskarpe og eksporten tregere. **Lukkervinkel** angir hvor mye.
- **Ta opp direkte** tar opp forhåndsvisningen på skjermen i sanntid, der nettleseren støtter det.
- **Teksting** legger til et **Innebygd spor**, eller **Sidefiler .vtt + .srt** ved siden av videoen.
- **Audio track** legger til musikk som går i løkke eller stopper med klippet, med opp- og nedtoning og et nivå. **Duck to** demper musikken mens klippet har lyd.
- **Lysbilder** spilles så lenge hvert av dem er satt til, eller så lenge som **Varighet** når de ikke har en egen tid. Lysbildeovergangen spilles som en overtoning.

Når en nettleser ikke kan lage MP4 eller WebM, gir en lenke som ber om det ene, deg det andre. Når et langt opptak mister bilder eller lengde, viser eksportpanelet endringen. I en lenke bruker du `vq`, `codec`, `fps`, `seconds` og `wait` ([URL-parametere](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details En animasjon som spilles i en nettleser
**HTML** fra et Lolly Design-dokument med tidslinje, eller fra Snippet, er én fil med kontroller for avspilling, spoling og lyd. Skrifter, bilder og lyd ligger i filen, og den spilles uten nett. En film med scener har også en meny. En sekvens med et video-, Lottie- eller 3D-klipp kan ikke eksporteres som HTML ennå, så eksporter en video.
:::

::: details Stillbilder fra en komposisjon med tidslinje
Et stillbilde fra en [sekvens](/info/sequence-editor.html) er bildet ved avspillingshodet. Flytt avspillingshodet til øyeblikket du vil ha, og eksporter.

Vil du ha flere stillbilder, angir du **Rammer** ved siden av størrelsen, opptil 64. Lolly deler sekvensen i like deler og tar midten av hver.

::: figure exporting-contact-sheet
Fire bilder fra én sekvens.
:::

PNG, JPG, WebP og SVG kommer i en ZIP: `<name>-01.png`, `-02.png` og så videre. PDF har én side for hvert stillbilde. I en lenke bruker du [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Teksting for kringkasting
Captions eksporterer også **TTML** og **SCC**, med de samme ordene og tidene som SRT- og VTT-filene.

- **TTML** er IMSC1.1 Text Profile med ett område nederst i midten. Den har ingen farge, skrift eller plassering for hver tekst.
- **SCC** har CEA-608-teksting av typen pop-on på kanal 1, med 29,97 bilder per sekund og tidskode med drop-frame. Hver tekst brytes ved 32 kolonner og har høyst 15 rader. Et tegn utenfor CEA-608-settene stopper eksporten, og meldingen viser tegnet. En tekst som ikke rekker å bli lastet, starter noen bilder for sent.

Lolly skriver ikke teksting av typen roll-up eller paint-on. SCC er ikke prøvd i et kringkastingsverktøy eller på en maskinvaredekoder, så test en fil i ditt eget system først.
:::

### Animerte bilder

**GIF** spilles overalt og passer til chat og e-post, men har få farger. **APNG** og **Animert WebP** har fulle farger og gjennomsiktighet. Ingen av dem har lyd.

### Lyd

Lolly Audiogram tar opp stemmen din eller bruker et klipp du legger til, og lagrer **MP3**, **WAV**, **M4A** eller **Opus**. Når du trimmer en ukomprimert WAV uten å endre volumet og uten toning, beholdes de opprinnelige samplene.

<!--i:eti-copy-->
## Mange filer samtidig

| Du har | Bruk |
|---|---|
| En tabell med én rad for hver fil | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) lager en ZIP med ferdige filer |
| Lagret arbeid i Prosjekter | **Rendre utvalg** eller **Rendre mappe** |
| Én endring i flere design | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) åpner dem side om side |

::: details Verktøy med flere sider
Booklet, Print Sheet, Lolly Doc Studio og Lolly Markdown Slides eksporterer PNG, JPG, WebP og SVG som én fil for hver side, i en ZIP. Print Sheet beholder hele arket og skjæremerkene med den DPI-en du har angitt. Battlecards, i den åpne mappen `community`, gjør hver rad i en tabell til en side i én PDF.
:::

<!--i:eti-palette-->
## Farge og HDR

Filer til skjerm bruker sRGB, og filer til trykk bruker CMYK. **HDR**-kortet gjør merkevarefargene og hvit tekst lysere på en HDR-skjerm, mens mørke områder forblir mørke. Kortet er av som standard.

::: details HDR (klare farger)
Kortet vises for PNG, JPG, AVIF, TIFF, MP4 og WebM. Det har fire glidebrytere: **Hvit** (det lyseste punktet, fra 400 til 2000 nits), **Reach** (hvor langt inn i tonene gløden når), **Dark lift** (`0` holder det mørke mørkt) og **Fokus** (hvor rike fargene er).

Du ser gløden i Preview, Quick Look og Safari på Apple-enheter, eller i Chrome på en HDR-skjerm. På en SDR-skjerm ser filen vanlig ut.

::: warning Mange plattformer fjerner HDR
En plattform som lagrer en ny kopi av det du laster opp, kan gjøre bildet mørkt eller utvasket. Bruk HDR der du selv styrer skjermen eller nettstedet.
:::

I en lenke bruker du `hdr=1`, eller `hdr=1600-60-0-50` for Hvit, Reach, Dark lift og Fokus. På [kommandolinjen](/info/cli.html) virker `--hdr=1` for PNG og JPG. Vil du beholde HDR-originaler mens du redigerer, kan du lese [Bred farge og HDR-redigering](/info/hdr-editing.html). [Mer om hdr](/info/url-parameters.html#more-on-hdr) lister hva hver fil inneholder.
:::

::: details Fargeprofiler
- **PNG og JPG:** sRGB, med innebygd profil.
- **TIFF:** ukomprimert sRGB.
- **Print PDF:** CMYK, med trykkstandarden i output intent.
- **Print TIFF:** CMYK-piksler, med trykkstandarden i metadataene og uten innebygd profil.
- **SVG:** sRGB.
- **EMF og EPS:** enhets-RGB. **EPS (CMYK)** er enhets-CMYK.
- **DXF:** AutoCAD Color Index.

Begge TIFF-formatene krever en datamaskin, fordi en nettleser på telefonen ikke kan vise dem.

SVG, EPS og DXF gjør tekst om til konturer. EMF beholder tekst som Office og Google Slides kan redigere, hvis du ikke krysser av for **Konturfonter**. I en vektor-PDF kan tekst som konturer fortsatt søkes i og kopieres. I en lenke bruker du [`_text`](/info/url-parameters.html#the-file) for å velge. [Farge i motoren](/info/colour-engine.html) forklarer hvordan Lolly arbeider med farge.
:::

::: details PDF/X-4 og din egen trykkprofil
Vil du ha en Print PDF som følger PDF/X-4, laster du inn din egen CMYK-profil og velger **Embed**-raden for den på **Profil**-kortet. Den innebygde FOGRA39-profilen konverterer farger, men legges ikke inn i filen, fordi den er en nyere versjon enn PDF/X-4 godtar. RGB-grafikk som ikke kunne konverteres, **Stempeldetaljer** eller et passord av typen **Sterk** hindrer også at filen kan merkes som PDF/X-4. [Når en Print PDF merkes som PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) har detaljene.
:::

<!--i:eti-badge-check-->
## Hva som registreres i filen

Lolly legger til opplysninger om hvordan filen ble laget. Åpne **Innholdspåstander** i eksportpanelet for å se dem, og fjern krysset for dem du ikke vil ha med.

::: figure exporting-what-travels
Hver opplysning, standardvalget og lenkeparameteren.
:::

::: details Velg en lisens for arbeidet ditt
**Lisens** starter på *Ingen (alle rettigheter forbeholdt)*. Du kan velge CC0 1.0, Public Domain Mark 1.0 eller en Creative Commons 4.0-lisens (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND eller BY-NC-ND). Navnet på lisensen og en lenke til den legges i metadataene og i Content Credential i filen. Lolly verken sjekker eller håndhever vilkårene. Valget lagres med dokumentet. I en lenke bruker du `licence=`. Verktøyet Claim har sitt eget lisensfelt.
:::

::: details Opphav og vannmerke
**Metadata.** Der formatet har feltene, har filen programvaren, kilden, navnet på verktøyet og krediteringslinjen din. Ingenting lastes opp.

**DRAFT-stempel.** Et eksperimentelt verktøy trykker et synlig stempel. Fjern krysset for **Include DRAFT stamp** for å utelate det.

**Lolly Imprint.** Dette usynlige vannmerket er på som standard i PNG, JPG, JPEG XL, WebP, AVIF, TIFF og BMP, og i bildene Lolly tegner inn i en PDF- eller PowerPoint-fil. Det legges aldri i et bilde som er ditt. Det tåler ny komprimering, så [Lolly Verify](/#/verify) kan fortsatt kjenne igjen en kopi. Det er et hint og beviser ikke hvor et bilde kommer fra. Det har ingen personopplysninger. Fjern krysset for **Lolly Imprint**, eller bruk `imprint=0`. Hvor godt det overlever i en AVIF som er kodet på nytt, er ikke målt. [Slik virker Lolly Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Varig legitimasjon.** Dette andre vannmerket bruker TrustMark-formatet, som andre verktøy kan lese. Det er av som standard, fordi det laster ned en modell én gang og gjør hver eksport tregere. Det virker for PNG, JPG, WebP, AVIF og TIFF i nettappen. Bruk `durable=1` i en lenke.
:::

::: details Designsystemet i filen
Filen registrerer designsystemet, den publiserte versjonen og [fargevarianten](/info/colourways.html), for eksempel *Records: Acme · Colourway: Beach*. Kortet **Designsystem** i **Innholdspåstander** viser den nøyaktige teksten før du eksporterer, og Lolly Design viser den under *Innebygd i eksporter*. Fjern krysset for kortet for å utelate opplysningene. Navnet på et designsystem kan være navnet på en kunde, så les teksten først.

Beskrivelsen har også fargevarianten: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Valget mellom lys og mørk blir ikke registrert.

[Lolly Verify](/#/verify) viser opplysningene som **Designsystem**. *Recreate with these settings* åpner verktøyet igjen med samme versjon og fargevariant. Har ikke denne enheten det designsystemet, åpnes verktøyet med det aktive.

Disse kjøringene utelater opplysningene: Lolly Batch, en mappe eksportert fra Prosjekter og en 3D-samling, og i terminalappen en CSV-batch, en eksport fra Prosjekter og visningen som gjengir alt. Eksporter én fil fra verktøyet for å registrere designsystemet.

I en lenke bruker du `_madewith=0` for å utelate opplysningene. På kommandolinjen bruker du `--no-madewith`. For MCP-serveren bruker du `madeWith: false`.
:::

::: details Merkevareferdigheter, merkevaresider og partnerselskaper i filen
**Merkevareferdigheter.** Når en agent oppgir [merkevareferdighetene](/info/brand-skills.html) den fulgte, har filen hver av dem med revisjonen, for eksempel *Guided by: acme-brand 1.0*. Lolly prøver ikke arbeidet mot en ferdighet. Listen kommer bare fra argumentet `brandSkills` i [MCP-serveren](/info/mcp.html), så et arbeid laget i appen har ingen. Teksten i en intern ferdighet registreres aldri. En PDF eller JPEG fra MCP-serveren har listen bare i sin Content Credential, så send med `c2pa` for de filene.

**Merkevareside.** Den som publiserer et designsystem, kan legge til adressen til [merkevaresiden](/info/brand-page.html#lead-back-from-your-files). Innstillingen er av som standard, og den er også av i et kopiert eller importert designsystem. Et administrert designsystem beholder adressen administratoren har angitt.

**Partnerselskap.** Et arbeid fra et partnerprogram i Lolly Work registrerer selskapet, programmet og revisjonen av selskapets opplysninger, for eksempel *Partner: Northwind IT (Resellers, EMEA)*, og revisjonen av partnersettet. Det registrerer ingen person, kontaktopplysninger, adresse eller valuta. Se [Partneropplysninger i filer](/info/manage/partner-programmes.html#the-partner-record-in-files).

Fjern krysset for kortet **Designsystem** for å utelate alt dette.
:::

::: details Hvor hvert format har opplysningene om designsystemet
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` og `brandPage` i påstanden `tools.lolly.export`.
- **PNG, JPEG, WebP og JXL:** de samme verdiene som `lolly:`-egenskaper i XMP-pakken, i navnerommet `https://lolly.tools/ns/export/1.0/`.
- **SVG:** de samme `lolly:`-egenskapene i `<metadata>`-blokken.
- **PDF:** nøkkelord, for eksempel *Design system: Acme* og *Colourway: Beach*.

HTML, Markdown og CSS har opplysningene bare i sin Content Credential. CSV, JSON, kalenderfiler, EPS, EMF, DXF og BMP kan ikke ha dem, så kortet vises ikke. En PNG som kommandolinjen tegner uten nettleser, har dem bare i sin Content Credential.
:::

::: details Content Credentials (C2PA)
En Content Credential er en signert [C2PA](https://c2pa.org)-oppføring om hva som laget filen, og når. En senere endring av filen vises som et brudd. **C2PA**-kortet er krysset av for nesten alle verktøy. Fjern krysset, eller bruk `c2pa=off` i en lenke, for å utelate den. En SVG mister da også Content Credentials for grafikk inne i den. Lolly signerer på enheten din, og nøkkelen forlater den aldri.

**Formater.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus og FLAC, og hver av disse i en ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, Office-formatene og de andre tekst- og dataformatene kan ikke ha en. Bare Lolly Verify kan lese den i WebM-, OGG- og Opus-filer. Andre lesere trenger at en SVGZ pakkes ut først.

**Hva en Content Credential registrerer**

- Verktøyet, appen og tidspunktet, og hvilken gjengivelsesmotor som tegnet en Lolly Design-side.
- [Designsystemet og fargevarianten](#the-design-system-record).
- Innstillingene dine. Menyvalg, tall, brytere og farger registreres som de er. Titler, navn, notater, lenker og datoer du skriver, registreres bare som fingeravtrykk, så ingen kan lese ordene i filen.
- Navnet og e-postadressen din som opphavsperson, bare når **Bruk mine opplysninger til å opprette** er på i **Innstillinger → Preferanser → Dine opplysninger**.
- Bilder på siden som har en egen Content Credential, og en eventuell AI-kilde registrert i dem. For Darkroom, Filter og Lolly Asset Export registreres bildet som originalen.
- [Krediterte verk](#source-credits), for eksempel emoji, og [lagrede låter](/info/generated-music.html#what-a-track-records) i en video- eller lydeksport. Den som laget en låt, registreres bare når **Bruk mine opplysninger til å opprette** er på.
- For et klipp fra [et opptak](/info/batch.html#start-from-a-recording): filnavnet og fingeravtrykket til opptaket, og hvor klippet starter og slutter. Ordene, de som snakker, og mappen er ikke med.
- [En godkjenning](/info/work-approvals.html#review-an-exported-file) fra Lolly Work, når en er registrert: ID-en, datoen og fingeravtrykket til filen som ble gjennomgått. Den har ingen navn, e-postadresser eller kommentarer.
- For en fil laget ut fra et [formål](/info/visual-intent.html#what-goes-in-the-file): formålet, verktøyet og språket. Prompten er et fingeravtrykk, hvis ikke personen eller agenten som kjører gjengivelsen, ber om at ordene registreres.

**Hva andre ser.** Adobe-apper, `c2patool` og contentcredentials.org/verify kan lese den. De viser signaturen som *unverified*, fordi nøkkelen ble laget på enheten din. Vil du signere med en [verifisert identitet](/info/content-credentials-identity.html), registrerer du deg i **Innstillinger → Preferanser → Content Credentials**.

For å sjekke en fil slipper du den på [Lolly Verify](/#/verify) eller kjører `lolly validate <file>`. En PDF med passord kan ikke ha en Content Credential. Hjelpeverktøy som endrer en av dine egne filer, legger ikke til noen.
:::

::: details Kildekrediteringer
Når et design bruker noe andre har laget, for eksempel et emojisett, registrerer Content Credential verket, skaperen, lisensen og hva som er endret. Raden **Kildekrediteringer** i **Innholdspåstander** viser hva hver kilde ber om, før du laster ned. Etter nedlastingen leser Lolly filen for å bekrefte krediteringene. Når en lisens gir deg et valg, viser et kort alternativene. Lolly stopper aldri nedlastingen. I et verktøy som tegnes som én SVG, kommer emoji fra enheten din og har ingen kreditering. [Kreative rettigheter og kreditering](/info/creative-rights.html) lister lisensene.
:::

<!--i:eti-lock-->
## Passordbeskyttelse

For en PDF eller en ZIP åpner du **Passord** i **Innholdspåstander** og skriver et passord. For en konfidensiell fil velger du **Strong: Encrypted AES-256**. **Weak: Simple Password** stopper bare tilfeldig åpning.

::: details Hva hver lås dekker
- **Svak PDF:** 40-biters RC4, for en RGB-PDF uten trykkmerker eller utfall. Passordet må være ren ASCII, og bare de første 32 tegnene teller.
- **Sterk PDF:** AES-256 (PDF 2.0), for alle PDF-er, også Print PDF og PDF-er i en batch-ZIP. En Print PDF beholder CMYK, merker og output intent, men kan ikke merkes som PDF/X-4.
- **ZIP:** en ZIP-eksport, en mappe fra Prosjekter eller en batch. Passordet låser alle filene i den, med ZipCrypto (svak) eller AES-256 (sterk). En PDF i den låses også med AES-256.

Et tomt passord betyr ingen lås. Lolly skriver aldri et passord du har skrevet, inn i en lenke. En lenke med `?password=` virker én gang, og Lolly fjerner passordet fra adressen ([mer om password](/info/url-parameters.html#more-on-password)).

For å sette passord på en delingslenke, se [Del en lenke](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopier, del eller send

- <!--i:photos--> **Kopier** legger filen på utklippstavlen. Der en nettleser ikke kan kopiere bilder, laster Lolly ned filen.
- <!--i:folder--> **Keep editable** lagrer designet i Prosjekter, så du kan endre det senere.
- <!--i:link--> **Del** lager [en lenke eller en .lolly-fil](/info/using.html#sharing-your-work).
- <!--i:upload--> **Send til** legger filen i en tjeneste du har koblet til, for eksempel Google Drive.
- <!--i:layers--> **More ways to save and reuse** har **Save to Projects folder…**, **Save output to Assets** og **Make many versions**.

::: details Delingslenker fra Google Drive, Nextcloud, S3, Dropbox og OneDrive
Når du har sendt en fil, lager **Lag en delingslenke** en lenke i den tjenesten uten ny opplasting. **Del via skyen din**, i delingsdialogen, sender en `.lolly`-fil og lager lenken til den i én operasjon. Panelet viser hvem som kan åpne lenken, og når den utløper.

For å slutte å dele åpner du **Lenker du har delt** i delingsdialogen. En Nextcloud-lenke kan ha passord og utløpsdato. En S3-lenke varer i 1 til 7 dager, og du kan ikke stoppe den før. Lolly beholder verken filen eller innloggingen din på en server. [Personvern](/info/privacy.html#every-network-request-the-app-can-make) lister hva hver tjeneste mottar.
:::

::: details Godkjenning og levering med Lolly Work (valgfritt)
En [organisasjon som bruker Lolly Work](/info/organisation.html), kan velge hvilke formater og innstillinger medlemmene ser. Der en fil trenger godkjenning, erstatter **Be om godkjenning** knappen **Last ned**.

Lolly Work kan også levere en fil til S3-, WebDAV- og HTTP-mål, med godkjenningstrinn, kvitteringer og en oppføring i revisjonsloggen. Den leveringen sender filen til organisasjonens tjeneste. En vanlig nedlasting blir på enheten din. Driftsansvarlige kan lese [leveringsveiledningen](/info/work-delivery.html) og [Batcher og automatisering med CLI-en](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Format-ID-er for lenker og CLI-en
I en lenke bruker du `format=png`. På [kommandolinjen](/info/cli.html) bruker du `--export=png`. [Lenker som gjør noe ved åpning](/info/url-export.html#every-format-value) lister alle verdiene. Kommandolinjen godtar også `svgz`, `wmf`, `bmp`, `aac`, `ogg` og `flac`, og pakkeformatene `rpm` og `tar.gz` legger filen i en Linux-pakke.
:::
