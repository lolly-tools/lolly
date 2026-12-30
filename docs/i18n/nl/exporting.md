# Een bestand exporteren

Druk op **Exporteren**, kies een formaat en druk op **Downloaden**. Lolly maakt het bestand op je apparaat.

![Een poster met een stratenplan van Brisbane in de kleurvariant Beach, met ernaast het geopende exportpaneel: bestandsnaam, formaat, afmeting en een vermelding van de kleurvariant](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exporteren in vier stappen

::: steps
- <!--i:eti-upload--> **Druk op Exporteren** Dat is de linkerhelft van de knop **Exporteren | Opslaan**. Op een telefoon is het de knop **Exporteren**.
- <!--i:eti-file--> **[Kies een formaat](#pick-a-format)** Het menu staat naast de bestandsnaam.
- <!--i:eti-crop--> **[Stel de afmeting in](#size-and-print-units)** Gebruik pixels voor een scherm en millimeters voor drukwerk.
- <!--i:eti-download--> **Druk op Downloaden** Daarna [vind je het bestand](/info/find-your-work.html#find-a-file-you-downloaded) in je downloads.
:::

Open een van deze en exporteer een kopie.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Kies een formaat

| Voor | Kies |
|---|---|
| Een scherm, een bericht of een dia | **PNG** |
| Een pagina, of alles wat je print | **PDF** |
| Een logo dat op elk formaat scherp moet blijven | **SVG** |

::: figure exporting-format-chooser
Formaten voor elk soort gebruik.
:::

::: details Elk formaat en waar het voor is
- **PNG**, **JPG**: een afbeelding voor elke app. JPG-bestanden zijn kleiner, PNG heeft geen kwaliteitsverlies
- **WebP**, **AVIF**: een kleinere afbeelding voor een website
- **SVG**: een logo of tekening op elk formaat. Een effect dat SVG niet kan tekenen, komt er als afbeelding in
- **EMF**: een tekening voor PowerPoint, Word of Google Drawings, met tekst die je kunt bewerken
- **EPS**, **EPS (CMYK)**: een tekening voor Illustrator of een drukker
- **DXF**: snijlijnen voor een lasersnijder, vinylplotter of CNC-machine
- **PDF**: een pagina die op ware grootte wordt geprint
- **Print PDF**, **Print TIFF**: CMYK-bestanden voor een drukpers
- **PowerPoint**, **Word**, **OpenDocument**: dia's en documenten die anderen kunnen bewerken
- **Penpot**, **InDesign IDML (static subset)**: een lay-out om in Penpot of InDesign te openen
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Geanimeerde WebP**: een bewegende afbeelding zonder geluid
- **Animated SVG**: een bewegende tekening die op elk formaat herhaalt (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: een tijdlijn uit Lolly Design voor Lottie-tools of Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: geluid zonder beeld
- **SRT**, **VTT**: ondertitels voor een videospeler
- **TTML**, **SCC**: [ondertitels voor uitzendingen](#broadcast-captions)
- **HTML**: een e-mail, een e-mailhandtekening, een webpagina of een animatie die in een browser speelt
- **MD**, **TXT**: platte tekst
- **ICS**, **VCF**: een agenda-afspraak of een contactkaart
- **CSV**, **JSON**: gegevens om opnieuw te gebruiken
- **SCORM (LMS)**: [een training](#scorm-course-packages)
- **ICO**: een favicon of app-pictogram in meerdere formaten
- **ZIP**: meerdere bestanden samen, zoals een [e-mail met de afbeeldingen](/info/create/email.html)

[Elk formaat dat Lolly kan openen en maken](/info/formats.html) heeft voor elk een kaart.
:::

::: details Tekst in een andere taal
Heeft een lettertype in je design system de letters, dan tekenen SVG en PDF ze als omtrekken. Heeft geen lettertype ze, dan gebruikt Lolly een [reservelettertype](/info/fallback-fonts.html), en het exportpaneel toont welk.

Tekst die geen enkel lettertype dekt, wordt in een PDF, EPS of WMF een afbeelding. Die woorden kun je niet selecteren of doorzoeken. In een SVG blijven ze gewone tekst. Het exportpaneel noemt de schriften. Voeg een lettertype met die letters toe om de woorden als vectortekst te houden.
:::

::: details Een tool in een ontwerp
Een afbeeldingsvak in Lolly Design kan een andere tool tonen, zoals een grafiek. In SVG en PDF blijft de grafiek een vector, in PNG, JPG en WebP wordt ze pixels. In HTML-, Markdown- en TXT-bestanden ontbreekt de ingesloten tool.
:::

### Transparantie

Vink in het exportpaneel **Transparent background** aan. PNG, WebP, AVIF, SVG, APNG en Geanimeerde WebP houden de transparantie, en GIF houdt een harde rand. JPG en PDF hebben altijd een achtergrond.

<!--i:eti-crop-->
## Afmetingen en drukeenheden

Stel de breedte, de hoogte en de eenheid in. In `mm`, `cm`, `in`, `pt` of `pc` stel je ook de **DPI** in, die op 300 begint. Dit is een A4:

![De rij met afmetingen ingesteld op 210 bij 297 mm, met het DPI-veld zichtbaar omdat de eenheid fysiek is](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Wil je meer detail in een afbeelding, gebruik dan een grotere breedte en hoogte of een hogere DPI.

::: details Wat elk formaat met een drukformaat doet
- **PDF:** een pagina van precies dat formaat.
- **PNG, JPG, WebP en TIFF:** de pixels voor dat formaat bij de DPI die je instelt, met de resolutie vastgelegd in het bestand.
- **SVG:** de drukeenheid, met een viewBox in pixels.

Een tool zonder velden voor de afmeting exporteert op zijn eigen pixelformaat.
:::

<!--i:eti-stamp-->
## Drukwerk

Voor een kantoorprinter heb je een **PDF** nodig. Een drukker heeft een **Print PDF** nodig, en die is in CMYK. Vink **Marks & bleed** aan om afloop, snijtekens en een kleurenbalk toe te voegen, en stel de afloop in millimeters in.

::: details Drukprofielen, zwarte inkt en tekens
**Profiel** bepaalt de drukstandaard. De standaardkeuze is **Coated FOGRA39**, en FOGRA51, SWOP en GRACoL staan in hetzelfde menu. Een kleur uit het design system met eigen inktwaarden houdt die waarden. Andere kleuren worden omgezet met het FOGRA39-profiel van Lolly, of met je eigen profiel als je de rij **Embed** daarvan kiest. FOGRA51, SWOP en GRACoL gebruiken een standaardomzetting.

Grijs en zwart worden alleen met de zwarte plaat gedrukt, zodat kleine letters scherp blijven. Zwarte tekst wordt over de kleur eronder gedrukt, zodat een kleine verschuiving op de pers geen witte rand geeft.

**Print TIFF** bevat CMYK-pixels voor een drukker die om een TIFF vraagt. Print TIFF en **EPS (CMYK)** gebruiken hetzelfde drukprofiel.

**Stempeldetails** drukt de datum, de tool en je naam in de marge af. Een naam in letters die het margelettertype niet heeft, zoals Arabisch of Chinees, wordt als afbeelding getekend.
:::

::: details PDF's met meerdere pagina's en hand-outs met notities
Booklet en vergelijkbare tools maken een PDF met een omslag, zo veel pagina's als de inhoud nodig heeft en een achterpagina, in A4, US Letter of A5. Deze bestanden zijn in RGB en hebben geen snijtekens of afloop. In Lolly Design vink je **Notitiehandout** aan voor een staande pagina per dia, met de sprekersnotities.
:::

::: details Steunkleuren als procesinkt
Een design system kan een kleur een steunkleur geven, zoals een Pantone- of HLC-kleur. De **Print PDF** drukt die kleur met een eigen plaat. In Lolly Demo heeft elke kleur een steunkleur, behalve Sugar, Daylight en Void.

Voor een bestand in vier kleuren vink je **Steunkleuren als procesinkt drukken** aan op de kaart **Profiel**. Elke steunkleur wordt dan gedrukt met cyaan, magenta, geel en zwart, volgens de CMYK-waarden uit het design system. Een kleur zonder CMYK-waarden wordt via het drukprofiel omgezet. Het vakje staat standaard uit. Het verschijnt alleen bij **Print PDF**, en alleen als het design system een steunkleur heeft.

Een afwerking, zoals folie, reliëf, spotlak of stans, houdt haar eigen plaat, ook als het vakje is aangevinkt.

**Print TIFF** en **EPS (CMYK)** hebben geen platen voor steunkleuren, dus alle inkt wordt in procesdruk gedrukt. Een afwerking verschijnt in die bestanden als zwarte vorm, en de kaart **Voordat je exporteert** meldt een fout.

In een link gebruik je `_spots=process`. Op de opdrachtregel gebruik je `--spots=process`. [Meer over _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Een afwerking op basis van het beeld
De kaart **Afwerking** voegt aan de **Print PDF** een plaat toe voor folie, spot-uv, reliëf, verdiept reliëf of softtouch. Kies de afwerking en daarna het hele beeld, de lichte delen, de donkere delen of één kleur. **Threshold** bepaalt vanaf welke lichtheid de plaat begint, van 0 (zwart) tot 100 (wit). Bij één kleur neemt een hogere waarde meer verwante kleuren mee.

Het beeld wordt ongewijzigd gedrukt en de plaat komt eroverheen. Een drukker die de plaat niet kan gebruiken, ziet op die plek vol zwart. De plaat loopt door in de afloop en laat doorzichtige delen van het beeld vrij. Past geen enkel deel van het beeld, dan heeft het bestand geen plaat voor de afwerking.

De kaart begint op **Geen**. Een design system kan ook een kleur als afwerking aanmerken, en één bestand kan beide hebben. De tool Finish Preview toont een afwerking op een afbeelding voordat je het drukwerk bestelt.

In een link gebruik je `_finish=foil:dark:50`. In [Drukklare uitvoer](/info/url-export.html#print-ready-output) staat elke optie.
:::

::: details Controles voor en na het exporteren
**Voordat je exporteert** is een kaart onder in het paneel. Je ziet het formaat en de afloop, de inktdekking, het aantal platen en het aantal pagina's. De kaart blokkeert nooit een export. Lolly Design toont de kaart altijd, met [eigen controles](/info/design.html#before-you-export). Voor de drukcontroles zet je **Print-preflight** aan in **Instellingen → Extra opties**. Print-preflight staat standaard uit, en een installatie van Lolly Work kan het voor haar leden aanzetten.

**Na het exporteren** leest Lolly het bestand en vergelijkt het met je keuzes: formaat, afmeting, lengte, transparantie, CMYK, HDR, Content Credentials en wachtwoord. Het paneel noemt elk verschil. De opdrachtregel schrijft de volledige lijst met [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [telt de platen en controleert een drukopdracht](/info/cli-automation.html#preflight-an-export-lolly-preflight) in een terminal.
:::

::: details Toegankelijkheid van een PDF controleren vanaf de opdrachtregel
Voor een PDF noemt `--export-report` ook 32 toegankelijkheidscontroles. De uitslag is geslaagd, mislukt, niet van toepassing of te beoordelen door een mens. Voor zes controles is altijd een mens nodig: leesvolgorde, kleurcontrast, flitsen, scripts, tijdslimieten en herhaalde links.

De lijst toont niet aan dat een PDF aan PDF/UA voldoet of dat mensen hem met hulptechnologie kunnen gebruiken. Test het bestand met een schermlezer. Een bestand waarvoor een wachtwoord nodig is, staat er als niet gecontroleerd. Wil je een PDF controleren die je hebt gekregen, sleep hem dan naar [Lolly Verify](/#/verify).
:::

::: details Kosten uit een tarievenkaart
Een kostenkaart kan de prijs van een drukopdracht berekenen uit een **tarievenkaart**, een prijslijst als JSON van je drukker. De app heeft geen knop om er een te laden. De kaart komt uit de catalogus van een installatie, of uit een optionele extensie die je op je eigen server aanzet. Zonder tarievenkaart verschijnt er geen prijs. Op de opdrachtregel gebruik je `--rate-card=<file.json>`.

Elke regel is het tarief van je drukker, vermenigvuldigd met een aantal van Lolly, zoals `4 plate × €35.00`. Bij het totaal staat wie de tarieven heeft uitgegeven en van welke datum ze zijn.

- Heeft een regel geen prijs, dan is er **geen totaal**.
- Is een aantal een maximum, dan staat er **tot** bij het subtotaal.
- Zijn de tarieven verlopen, dan zie je alleen aantallen totdat je op **Deze tarieven toch gebruiken** drukt.
- Open je een **link**, dan blijven prijzen verborgen totdat je ze op dat apparaat opvraagt.

De kaart hoort niet bij het bestand, en alleen je drukker kan een offerte geven.
:::

<!--i:eti-pen-->
## Bestanden die elders bewerkbaar blijven

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda en andere tools exporteren PowerPoint, met één dia per pagina. Een collega kan de tekst en vormen bewerken en de afbeeldingen eruit halen.

![Het exportpaneel met PowerPoint geselecteerd: één dia per pagina, tekst en vormen blijven bewerkbaar](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Wat in PowerPoint bewerkbaar blijft
- **Tekst** wordt een tekstvak met hetzelfde lettertype, dezelfde grootte, kleur, dikte en uitlijning.
- **Logo's en pictogrammen** zijn SVG-afbeeldingen. Kies in PowerPoint **Converteren naar vorm** om er een te bewerken.
- **Afbeeldingen** blijven los en op volle resolutie. Een bijgesneden afbeelding houdt het verborgen deel. Een filter of mengvorm wordt deel van de afbeelding.
- **Achtergronden, randen en lijnen** worden vormen. Cirkels, ellipsen en pillen uit Lolly Design blijven vormen.

De lay-out is een benadering. Een ingewikkeld filter of masker wordt een afbeelding. Alle dia's krijgen het formaat van de eerste pagina.

Wil je een presentatie in Lolly gebruiken, lees dan [Een presentatie omzetten](/info/rebrand.html) of [Een ontwerp importeren](/info/design-import.html).
:::

::: details Penpot
De meeste tools die SVG exporteren, maken ook een bestand voor **Penpot** (`.penpot`). Kies in Penpot een project en dan **Import**. Heb je Penpot aan Lolly gekoppeld, dan importeert **Verzenden naar Penpot** het bestand voor je.

- Tekst, vormen, paden, verlopen en afbeeldingen blijven bewerkbaar.
- Een kleur of lettertype uit je design system is een gekoppelde token. Wijzig de token en elke vorm die hem gebruikt, verandert mee.
- Het hele ontwerp is een component in het paneel Assets.
- Een ingewikkelde illustratie of een live canvas wordt een afbeelding.

Elk frame uit Lolly Design wordt een board. De kleuren, typografie en tokens van het design system gaan ook mee. Wil je een gewijzigde token terughalen, importeer het bestand dan in [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument en InDesign
**Lolly Doc Studio** exporteert **Word** (DOCX) en **OpenDocument** (ODT) met alinea's en koppen die je kunt bewerken. Het Word-bestand gebruikt de lettertypen en tekstkleur van het design system en het paginaformaat dat je kiest.

**Lolly Design** exporteert **InDesign IDML (static subset)**: tekst, rechthoeken, ovalen en PNG- of JPEG-afbeeldingen, met één spread per artboard. Controleer in InDesign de koppelingen naar afbeeldingen, de lettertypen en de tekstomloop. Effecten, animatie, samengestelde artikelen en vormen die niet worden ondersteund, houden de export tegen, en een rapport noemt ze. Is het ontwerp af, stuur dan een PDF.
:::

::: details Tijdlijnen: dotLottie en Premiere
Vanuit een tijdlijn in Lolly Design maakt **dotLottie** een animatie die je in Lottie-tools kunt bewerken. In [Lottie-animaties](/info/sequence-editor.html#lottie-animations) staat wat het bestand bewaart. **Premiere XML + media** bundelt de clips en hun originele media voor Premiere. Zie [Uitwisselen met Premiere XML](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (cursuspakketten)
Zet **Training en cursussen** aan in **Instellingen → Extra opties**. Kies daarna **Cursus exporteren** in een tool, of voor een map of selectie in Projecten. In Lolly Design kies je **SCORM (LMS)** en druk je op **Downloaden**.

1. Controleer de inhoud en de volgorde.
2. Kies voor elke bron vaste pagina's, video, audio of een download, en voeg lestekst en beschrijvingen toe.
3. Bekijk een voorbeeld van de cursus.
4. Kies Website, SCORM 1.2, SCORM 2004 4th Edition of een experimenteel xAPI-doel en download de ZIP.

Cursisten moeten elke verplichte les bevestigen en Finish kiezen. Voor het pakket is geen Lolly-account nodig. Zet een ZIP voor een website op een webhost, of importeer een ZIP voor een LMS zonder iets te wijzigen, en test het daar voordat je de cursus deelt. [Een cursus bouwen](/info/training-creators.html) is de volledige gids.
:::

### DXF (snijbestanden)

Lasersnijders, vinylplotters en CNC-machines lezen DXF. Een ontwerp met Street Map bestaat alleen uit lijnen, dus elke weg wordt een snijpad.

::: showcase
![Een Street Map-render van Parijs in inkt op crème - een zuivere lijntekening, zodat elke lijn behouden blijft bij de overdracht naar een snijmachine](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Parijs als zeven snijpaden.
:::

::: details Wat een DXF-bestand weglaat
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map en Wordmark exporteren DXF in het formaat van AutoCAD R12, met omtrekken in millimeters. Tekst wordt omtrekken. Elke kleur wordt de dichtstbijzijnde kleur uit de AutoCAD Color Index, die vaak bepaalt wat de snijmachine doet.

Een foto of een vlak met een filter heeft geen snijpad. De export laat dat vlak weg en waarschuwt je. Gebruik SVG of PDF om afbeeldingen te houden. Tekst die geen lettertype dekt, ook geen [reservelettertype](/info/fallback-fonts.html), houdt de export tegen, met een melding die de tekst noemt.
:::

<!--i:eti-film-->
## Beweging en geluid

### Video

Kies **MP4** of **WebM** en stel de **Duur** in. **Start na** wacht even voordat de opname begint, zodat lettertypen en animaties klaarstaan.

![De tijdsinstellingen voor een geanimeerde export: Start after, Duration, Motion blur met de bijbehorende Shutter angle en Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Voor een presentatie open je in Lolly Design het menu Presenteren en kies je **Dia's exporteren als video**.

::: details Kwaliteit, codecs, ondertitels en muziek
- **Kwaliteit** heeft Kleiner bestand, Gebalanceerd en Beste kwaliteit. **Geavanceerd** bevat **Codec**, **Framerate**, **Rate-modus** en **Encoder**.
- **Bewegingsonscherpte** (Uit, Conceptkwaliteit, Standaard of Hoog) maakt snelle beweging onscherp en de export trager. **Sluiterhoek** bepaalt hoeveel.
- **Live opnemen** neemt het voorbeeld op je scherm in realtime op, als de browser dat ondersteunt.
- **Ondertitels** voegt een **Ingesloten spoor** toe, of een **Sidecar .vtt + .srt** naast de video.
- **Audiospoor** voegt muziek toe die zich herhaalt of met de clip stopt, met fades en een volume. **Duck to** zet de muziek zachter als de clip geluid heeft.
- **Dia's** duren elk hun eigen tijd, of de **Duur** als ze er geen hebben. De overgang tussen dia's is een overvloeier.

Kan een browser geen MP4 of WebM maken, dan krijg je bij een link die erom vraagt het andere formaat. Verliest een lange opname frames of lengte, dan toont het exportpaneel wat er is veranderd. In een link gebruik je `vq`, `codec`, `fps`, `seconds` en `wait` ([URL-parameters](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Een animatie die in een browser speelt
**HTML** uit een document met een tijdlijn in Lolly Design, of uit Snippet, is één bestand met knoppen voor afspelen, zoeken en geluid. Lettertypen, afbeeldingen en geluid zitten erin, en het bestand speelt offline. Een film met scènes heeft ook een menu. Een sequence met een video-, Lottie- of 3D-clip kan nog niet als HTML worden geëxporteerd, dus exporteer dan een video.
:::

::: details Stilstaande beelden uit een compositie met een tijdlijn
Een stilstaand beeld uit een [sequence](/info/sequence-editor.html) is het frame bij de afspeelkop. Zet de afspeelkop op het moment dat je wilt en exporteer.

Wil je er meer, stel dan **Frames** naast de afmeting in, tot 64. Lolly verdeelt de sequence in gelijke delen en neemt van elk het midden.

::: figure exporting-contact-sheet
Vier frames uit één sequence.
:::

PNG, JPG, WebP en SVG komen in een ZIP: `<name>-01.png`, `-02.png` enzovoort. Een PDF heeft één pagina per beeld. In een link gebruik je [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Ondertitels voor uitzendingen
Captions exporteert ook **TTML** en **SCC**, met dezelfde woorden en tijden als de SRT- en VTT-bestanden.

- **TTML** is het IMSC1.1 Text Profile met één gebied midden onderaan. Kleur, lettertype en positie per ondertitel zitten er niet in.
- **SCC** heeft CEA-608-ondertitels in pop-onstijl op kanaal 1, met 29,97 frames per seconde en drop-frame-tijdcode. Elke ondertitel breekt af na 32 kolommen en heeft hoogstens 15 rijen. Een teken buiten de CEA-608-sets houdt de export tegen, en de melding toont het teken. Een ondertitel die niet op tijd kan laden, begint een paar frames later.

Lolly schrijft geen ondertitels in roll-up- of paint-onstijl. SCC is niet gecontroleerd in een uitzendprogramma of op een hardwaredecoder, dus test eerst een bestand in je eigen systeem.
:::

### Geanimeerde afbeeldingen

Kies **GIF** voor chat en e-mail. Het speelt overal, maar heeft weinig kleuren. **APNG** en **Geanimeerde WebP** hebben volle kleur en transparantie. Geen van drie heeft geluid.

### Audio

Lolly Audiogram neemt je stem op, of gebruikt een clip die je toevoegt, en bewaart **MP3**, **WAV**, **M4A** of **Opus**. Snijd je een ongecomprimeerde WAV bij zonder het volume te wijzigen en zonder fades, dan blijven de originele samples behouden.

<!--i:eti-copy-->
## Veel bestanden tegelijk

| Je hebt | Gebruik |
|---|---|
| Een tabel met een rij per bestand | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) maakt een ZIP met kant-en-klare bestanden |
| Opgeslagen werk in Projecten | **Selectie renderen** of **Map renderen** |
| Eén wijziging voor meerdere ontwerpen | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) opent ze naast elkaar |

::: details Tools met meerdere pagina's
Booklet, Print Sheet, Lolly Doc Studio en Lolly Markdown Slides exporteren PNG, JPG, WebP en SVG als één bestand per pagina, in een ZIP. Print Sheet houdt het hele vel met de snijtekens op de DPI die je instelt. Battlecards, in de opensourcemap `community`, maakt van elke rij van een tabel een pagina in één PDF.
:::

<!--i:eti-palette-->
## Kleur en HDR

Bestanden voor schermen gebruiken sRGB en bestanden voor drukwerk CMYK. De kaart **HDR** maakt je merkkleuren en witte tekst helderder op een HDR-scherm, terwijl donkere delen donker blijven. De kaart staat standaard uit.

::: details HDR (heldere kleuren)
De kaart verschijnt bij PNG, JPG, AVIF, TIFF, MP4 en WebM. Ze heeft vier schuifregelaars: **Wit** (het helderste punt, 400 tot 2000 nits), **Reach** (hoe ver de gloed in de tonen doorloopt), **Dark lift** (`0` houdt donker donker) en **Focus** (kleurrijkdom).

Je ziet de gloed in Voorvertoning, Snelle weergave en Safari op Apple-apparaten, of in Chrome op een HDR-monitor. Op een SDR-scherm ziet het bestand er normaal uit.

::: warning Veel platforms verwijderen HDR
Een platform dat van je upload een nieuwe kopie maakt, kan de afbeelding donker of flets achterlaten. Gebruik HDR waar je het scherm of de site zelf beheert.
:::

In een link gebruik je `hdr=1`, of `hdr=1600-60-0-50` voor Wit, Reach, Dark lift en Focus. Op de [opdrachtregel](/info/cli.html) werkt `--hdr=1` voor PNG en JPG. Wil je HDR-originelen behouden terwijl je bewerkt, lees dan [Breed kleurbereik en HDR](/info/hdr-editing.html). In [Meer over hdr](/info/url-parameters.html#more-on-hdr) staat wat elk bestand bevat.
:::

::: details Kleurprofielen
- **PNG en JPG:** sRGB, met een ingesloten profiel.
- **TIFF:** ongecomprimeerd sRGB.
- **Print PDF:** CMYK, met de drukstandaard in de output intent.
- **Print TIFF:** CMYK-pixels, met de drukstandaard in de metadata en zonder ingesloten profiel.
- **SVG:** sRGB.
- **EMF en EPS:** apparaat-RGB. **EPS (CMYK)** is apparaat-CMYK.
- **DXF:** de AutoCAD Color Index.

Voor beide TIFF-formaten heb je een computer nodig, want een browser op een telefoon kan ze niet tonen.

SVG, EPS en DXF zetten tekst om in omtrekken. EMF houdt tekst die Office en Google Slides kunnen bewerken, tenzij je **Lettertypes omlijnen** aanvinkt. In een vector-PDF kun je omgezette tekst nog steeds doorzoeken en kopiëren. In een link kies je met [`_text`](/info/url-parameters.html#the-file). [Kleur in de engine](/info/colour-engine.html) legt uit hoe Lolly met kleur werkt.
:::

::: details PDF/X-4 en je eigen drukprofiel
Voor een Print PDF die aan PDF/X-4 voldoet, laad je een eigen CMYK-profiel en kies je de rij **Embed** daarvan op de kaart **Profiel**. Het ingebouwde FOGRA39-profiel zet kleuren om maar wordt niet ingesloten, omdat het een nieuwere versie is dan PDF/X-4 toestaat. Ook RGB-beeld dat niet kon worden omgezet, **Stempeldetails** of een wachtwoord op **Strong** voorkomt dat het bestand zich PDF/X-4 noemt. In [Wanneer een Print PDF zich PDF/X-4 noemt](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) staan de details.
:::

<!--i:eti-badge-check-->
## Wat er in het bestand wordt vastgelegd

Lolly legt in het bestand vast hoe het is gemaakt. Open **Inhoudsclaims** in het exportpaneel om te zien wat er staat, en haal het vinkje weg bij wat je niet wilt.

::: figure exporting-what-travels
Alles wat wordt vastgelegd, met de standaardkeuze en de linkparameter.
:::

::: details Een licentie voor je werk kiezen
**Licentie** begint op *Geen (alle rechten voorbehouden)*. Je kunt CC0 1.0, het Public Domain Mark 1.0 of een Creative Commons 4.0-licentie kiezen (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND of BY-NC-ND). De naam en een link naar de licentie komen in de metadata van het bestand en in het Content Credential. Lolly controleert of handhaaft de voorwaarden niet. De keuze wordt met het document opgeslagen. In een link gebruik je `licence=`. De tool Claim heeft een eigen licentieveld.
:::

::: details Herkomst en watermerk
**Metadata.** Als het formaat er velden voor heeft, bevat het bestand de software, de bron, de naam van de tool en jouw vermelding. Er wordt niets geüpload.

**DRAFT-stempel.** Een experimentele tool drukt een zichtbaar stempel af. Haal het vinkje weg bij **Include DRAFT stamp** om het stempel weg te laten.

**Lolly Imprint.** Dit onzichtbare watermerk staat standaard aan in PNG, JPG, JPEG XL, WebP, AVIF, TIFF en BMP, en in de afbeeldingen die Lolly in een PDF- of PowerPoint-bestand tekent. Het komt nooit in een afbeelding van jou. Het blijft bestaan als een bestand opnieuw wordt gecomprimeerd, dus [Lolly Verify](/#/verify) kan een kopie nog herkennen. Het is een aanwijzing en bewijst niet waar een afbeelding vandaan komt. Er zitten geen persoonsgegevens in. Haal het vinkje weg bij **Lolly Imprint**, of gebruik `imprint=0`. Of het een opnieuw gecodeerde AVIF overleeft, is niet gemeten. [Hoe de Imprint werkt](/info/what-verify-checks.html#the-lolly-imprint)

**Duurzaam credential.** Dit tweede watermerk gebruikt het TrustMark-formaat, dat andere tools kunnen lezen. Het staat standaard uit, omdat het één keer een model downloadt en elke export trager maakt. Het werkt voor PNG, JPG, WebP, AVIF en TIFF in de webapp. In een link gebruik je `durable=1`.
:::

::: details De gegevens over het design system
Het bestand legt het design system, de gepubliceerde versie en de [kleurvariant](/info/colourways.html) vast, zoals *Records: Acme · Colourway: Beach*. De kaart **Design system** onder **Inhoudsclaims** toont de precieze woorden voordat je exporteert, en Lolly Design noemt ze onder *Ingesloten in exports*. Haal het vinkje van de kaart weg om deze gegevens weg te laten. De naam van een design system kan de naam van een klant zijn, dus lees de woorden eerst.

Ook de beschrijving noemt de kleurvariant: *"Made with https://lolly.tools : Chart (Beach colourway)"*. De keuze voor licht of donker wordt niet vastgelegd.

[Lolly Verify](/#/verify) toont deze gegevens als **Design system**. *Recreate with these settings* opent de tool opnieuw met dezelfde versie en kleurvariant. Heeft dit apparaat dat design system niet, dan opent de tool met het design system dat bij jou actief is.

Bij deze taken ontbreken de gegevens: Lolly Batch, een map die je uit Projecten exporteert en een 3D-collectie, en in de terminalapp een CSV-batch, een export uit Projecten en de weergave die alles rendert. Exporteer één bestand vanuit de tool om het design system wel vast te leggen.

In een link laat `_madewith=0` de gegevens weg. Op de opdrachtregel gebruik je `--no-madewith` en bij de MCP-server `madeWith: false`.
:::

::: details Merkvaardigheden, merkpagina's en partnerbedrijven in de gegevens
**Merkvaardigheden.** Noemt een agent de [merkvaardigheden](/info/brand-skills.html) die hij heeft gevolgd, dan legt het bestand ze vast, elk met de revisie, zoals *Guided by: acme-brand 1.0*. Lolly toetst het ontwerp niet aan een vaardigheid. De lijst komt alleen uit het argument `brandSkills` van de [MCP-server](/info/mcp.html), dus een ontwerp uit de app heeft er geen. De tekst van een interne vaardigheid wordt nooit vastgelegd. Een PDF of JPEG van de MCP-server bewaart de lijst alleen in het Content Credential, dus geef voor die bestanden `c2pa` mee.

**Merkpagina.** Wie een design system publiceert, kan het adres van de [merkpagina](/info/brand-page.html#lead-back-from-your-files) laten vastleggen. De instelling staat standaard uit, ook in een gekopieerd of geïmporteerd design system. Een beheerd design system houdt het adres dat de beheerder heeft ingesteld.

**Partnerbedrijf.** Een ontwerp uit een partnerprogramma van Lolly Work legt het bedrijf, het programma en de revisie van de bedrijfsgegevens vast, zoals *Partner: Northwind IT (Resellers, EMEA)*, en de revisie van de partnerkit. Personen, contactgegevens, adressen en valuta staan er niet in. Zie [Wat bestanden over een partner vastleggen](/info/manage/partner-programmes.html#the-partner-record-in-files).

Haal het vinkje weg bij de kaart **Design system** om dit allemaal weg te laten.
:::

::: details Waar elk formaat de gegevens over het design system bewaart
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` en `brandPage` in de verklaring `tools.lolly.export`.
- **PNG, JPEG, WebP en JXL:** dezelfde waarden als `lolly:`-eigenschappen in het XMP-pakket, in de naamruimte `https://lolly.tools/ns/export/1.0/`.
- **SVG:** dezelfde `lolly:`-eigenschappen in het blok `<metadata>`.
- **PDF:** trefwoorden, zoals *Design system: Acme* en *Colourway: Beach*.

HTML, Markdown en CSS bewaren de gegevens alleen in hun Content Credential. CSV, JSON, agendabestanden, EPS, EMF, DXF en BMP kunnen niets vastleggen, dus daar verschijnt de kaart niet. Een PNG die de opdrachtregel zonder browser tekent, bewaart de gegevens alleen in het Content Credential.
:::

::: details Content Credentials (C2PA)
Een Content Credential is een ondertekende [C2PA](https://c2pa.org)-verklaring over waarmee en wanneer het bestand is gemaakt. Wordt het bestand later gewijzigd, dan klopt de verklaring niet meer en is dat te zien. De kaart **C2PA** is bij bijna elke tool aangevinkt. Haal het vinkje weg, of gebruik `c2pa=off` in een link, om het Content Credential weg te laten. Een SVG verliest dan ook het Content Credential van beeld dat erin zit. Lolly ondertekent op je apparaat, en de sleutel verlaat het apparaat nooit.

**Formaten.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus en FLAC, en elk hiervan in een ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, de Office-formaten en de andere tekst- en dataformaten kunnen er geen hebben. Alleen Lolly Verify leest het Content Credential in WebM-, OGG- en Opus-bestanden. Voor andere lezers moet je een SVGZ eerst uitpakken.

**Wat een Content Credential vastlegt**

- De tool, de app en de tijd, en welke renderer een pagina uit Lolly Design heeft getekend.
- Het [design system en de kleurvariant](#the-design-system-record).
- Je instellingen. Menukeuzes, getallen, schakelaars en kleuren worden vastgelegd zoals ze zijn. Titels, namen, notities, links en datums die je typt, worden alleen als vingerafdruk vastgelegd, zodat niemand de woorden in het bestand kan lezen.
- Je naam en e-mailadres als maker, alleen als **Gebruik mijn gegevens om te maken** aanstaat in **Instellingen → Voorkeuren → Je gegevens**.
- Afbeeldingen op de pagina die een eigen Content Credential hebben, en een AI-bron die daarin staat. Bij Darkroom, Filter en Lolly Asset Export wordt de afbeelding als origineel vastgelegd.
- [Werk met vermelding](#source-credits), zoals emoji, en [opgeslagen melodieën](/info/generated-music.html#what-a-track-records) in een video- of audio-export. De maker van een melodie wordt alleen vastgelegd als **Gebruik mijn gegevens om te maken** aanstaat.
- Bij een clip uit [een opname](/info/batch.html#start-from-a-recording): de bestandsnaam en vingerafdruk van de opname, en het begin en einde van de clip. De woorden, de sprekers en de map blijven weg.
- [Een goedkeuring](/info/work-approvals.html#review-an-exported-file) uit Lolly Work, als die is vastgelegd: de id, de datum en de vingerafdruk van het beoordeelde bestand. Namen, e-mailadressen en opmerkingen staan er niet in.
- Bij een bestand dat vanuit een [intentie](/info/visual-intent.html#what-goes-in-the-file) is gemaakt: het doel, de tool en de taal. De prompt is een vingerafdruk, tenzij de persoon of agent die rendert vraagt de woorden vast te leggen.

**Wat anderen zien.** Adobe-apps, `c2patool` en contentcredentials.org/verify kunnen het Content Credential lezen. Ze tonen de ondertekenaar als *unverified*, omdat de sleutel op je apparaat is gemaakt. Wil je ondertekenen met een [geverifieerde identiteit](/info/content-credentials-identity.html), meld je dan aan in **Instellingen → Voorkeuren → Content Credentials**.

Wil je een bestand controleren, sleep het dan naar [Lolly Verify](/#/verify) of voer `lolly validate <file>` uit. Een PDF met een wachtwoord kan geen Content Credential hebben. Hulpprogramma's die een eigen bestand van je wijzigen, voegen er geen toe.
:::

::: details Bronvermeldingen
Gebruikt een ontwerp werk van iemand anders, zoals een emojiset, dan legt het Content Credential het werk, de maker, de licentie en de wijzigingen vast. De rij **Bronvermeldingen** onder **Inhoudsclaims** toont vóór het downloaden wat elke bron vraagt. Na het downloaden leest Lolly het bestand om te controleren of de vermeldingen erin staan. Laat een licentie je kiezen, dan toont een kaart de opties. Lolly blokkeert de download nooit. In een tool die als één SVG wordt getekend, komen emoji van je apparaat en krijgen ze geen vermelding. In [Creatieve rechten en vermeldingen](/info/creative-rights.html) staan de licenties.
:::

<!--i:eti-lock-->
## Wachtwoordbeveiliging

Voor een PDF of een ZIP open je **Wachtwoord** onder **Inhoudsclaims** en typ je een wachtwoord. Is het bestand vertrouwelijk, kies dan **Strong: Encrypted AES-256**. **Weak: Simple Password** houdt alleen toevallige lezers tegen.

::: details Wat elk slot afsluit
- **PDF op Weak:** 40-bits RC4, voor een RGB-PDF zonder snijtekens of afloop. Het wachtwoord moet gewone ASCII zijn, en alleen de eerste 32 tekens tellen.
- **PDF op Strong:** AES-256 (PDF 2.0), voor elke PDF, ook een Print PDF en PDF's in een ZIP uit Batch. Een Print PDF houdt CMYK, snijtekens en output intent, maar kan zich geen PDF/X-4 noemen.
- **ZIP:** een ZIP-export, een map uit Projecten of een batch. Het wachtwoord sluit elk bestand erin af, met ZipCrypto (Weak) of AES-256 (Strong). Een PDF erin wordt ook met AES-256 afgesloten.

Een leeg wachtwoord betekent geen slot. Lolly schrijft een getypt wachtwoord nooit in een link. Een link met `?password=` werkt één keer, en Lolly haalt het wachtwoord uit het adres ([meer over password](/info/url-parameters.html#more-on-password)).

Een wachtwoord op een deellink zetten doe je via [Een link delen](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopiëren, delen of versturen

- <!--i:photos--> **Kopiëren** zet het bestand op je klembord. Kan een browser geen afbeeldingen kopiëren, dan downloadt Lolly het bestand.
- <!--i:folder--> **Keep editable** bewaart het ontwerp in Projecten, zodat je het later kunt wijzigen.
- <!--i:link--> **Delen** maakt [een link of een .lolly-bestand](/info/using.html#sharing-your-work).
- <!--i:upload--> **Versturen naar** zet het bestand in een dienst die je hebt gekoppeld, zoals Google Drive.
- <!--i:layers--> **More ways to save and reuse** bevat **Save to Projects folder…**, **Save output to Assets** en **Make many versions**.

::: details Deellinks van Google Drive, Nextcloud, S3, Dropbox en OneDrive
Nadat je een bestand hebt verstuurd, maakt **Deellink maken** een link in die dienst zonder tweede upload. **Delen via je cloud** in het venster Delen verstuurt een `.lolly`-bestand en maakt meteen de link. Het paneel toont wie de link kan openen en wanneer hij verloopt.

Wil je stoppen met delen, open dan **Links die je hebt gedeeld** in het venster Delen. Een Nextcloud-link kan een wachtwoord en een vervaldatum hebben. Een S3-link blijft 1 tot 7 dagen geldig en kun je niet eerder stoppen. Lolly bewaart geen kopie van het bestand of je aanmelding op een server. In het [privacybeleid](/info/privacy.html#every-network-request-the-app-can-make) staat wat elke dienst ontvangt.
:::

::: details Goedkeuringen en levering met Lolly Work (optioneel)
Een [organisatie die Lolly Work gebruikt](/info/organisation.html), kan kiezen welke formaten en instellingen haar leden zien. Waar een bestand goedkeuring nodig heeft, staat **Goedkeuring vragen** in plaats van **Downloaden**.

Lolly Work kan een bestand ook afleveren bij S3-, WebDAV- en HTTP-bestemmingen, met goedkeuringsstappen, ontvangstbewijzen en een auditlog. Het bestand gaat dan naar de dienst van de organisatie. Een gewone download blijft op je apparaat. Voor beheerders zijn er de [gids voor levering](/info/work-delivery.html) en [Batch en automatisering met de CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Formaat-id's voor links en de CLI
In een link gebruik je `format=png`. Op de [opdrachtregel](/info/cli.html) gebruik je `--export=png`. In [Links die iets doen bij openen](/info/url-export.html#every-format-value) staat elke waarde. De opdrachtregel accepteert ook `svgz`, `wmf`, `bmp`, `aac`, `ogg` en `flac`, en de pakketformaten `rpm` en `tar.gz` zetten het bestand in een Linux-pakket.
:::
