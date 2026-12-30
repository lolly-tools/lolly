# Exportera en fil

Tryck på **Exportera**, välj ett format och tryck på **Ladda ner**. Lolly gör filen på din enhet.

![En affisch med en gatukarta över Brisbane i färgvarianten Beach, med exportpanelen öppen bredvid: filnamn, format, storlek och en uppgift om färgvarianten](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exportera i fyra steg

::: steps
- <!--i:eti-upload--> **Tryck på Exportera** Det är den vänstra halvan av knappen **Exportera | Spara**. På en telefon är det knappen **Exportera**.
- <!--i:eti-file--> **[Välj ett format](#pick-a-format)** Menyn finns bredvid filnamnet.
- <!--i:eti-crop--> **[Ställ in storleken](#size-and-print-units)** Använd pixlar för en skärm och millimeter för tryck.
- <!--i:eti-download--> **Tryck på Ladda ner** Sedan [hittar du filen](/info/find-your-work.html#find-a-file-you-downloaded) bland dina nedladdningar.
:::

Öppna en av de här och exportera en kopia.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Välj ett format

| För | Välj |
|---|---|
| En skärm, ett meddelande eller en presentation | **PNG** |
| En sida, eller allt du skriver ut | **PDF** |
| En logotyp som ska vara skarp i alla storlekar | **SVG** |

::: figure exporting-format-chooser
Format för varje användning.
:::

::: details Alla format och vad de är till för
- **PNG**, **JPG**: en bild för vilken app som helst. JPG-filer är mindre, och PNG har ingen kvalitetsförlust
- **WebP**, **AVIF**: en mindre bild för en webbplats
- **SVG**: en logotyp eller teckning i valfri storlek. En effekt som SVG inte kan rita läggs in som en bild
- **EMF**: en teckning för PowerPoint, Word eller Google Teckningar, med text du kan redigera
- **EPS**, **EPS (CMYK)**: en teckning för Illustrator eller ett tryckeri
- **DXF**: skärlinjer för en laserskärare, vinylplotter eller CNC-maskin
- **PDF**: en sida som skrivs ut i sin verkliga storlek
- **Print PDF**, **Print TIFF**: CMYK-filer för en tryckpress
- **PowerPoint**, **Word**, **OpenDocument**: presentationer och dokument som andra kan redigera
- **Penpot**, **InDesign IDML (static subset)**: en layout att öppna i Penpot eller InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Animerad WebP**: en rörlig bild utan ljud
- **Animated SVG**: en rörlig teckning som loopar i valfri storlek (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: en tidslinje från Lolly Design för Lottie-verktyg eller Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: ljud utan bild
- **SRT**, **VTT**: undertexter för en videospelare
- **TTML**, **SCC**: [undertexter för tv-sändning](#broadcast-captions)
- **HTML**: ett mejl, en e-postsignatur, en webbsida eller en animation som spelas i en webbläsare
- **MD**, **TXT**: vanlig text
- **ICS**, **VCF**: en kalenderhändelse eller ett kontaktkort
- **CSV**, **JSON**: data att använda igen
- **SCORM (LMS)**: [en kurs](#scorm-course-packages)
- **ICO**: en favicon eller appikon i flera storlekar
- **ZIP**: flera filer tillsammans, till exempel ett [mejl med sina bilder](/info/create/email.html)

[Alla format som Lolly kan öppna och skapa](/info/formats.html) har ett kort för varje format.
:::

::: details Text på ett annat språk
När ett typsnitt i ditt designsystem har bokstäverna ritas de som konturer i SVG och PDF. När inget typsnitt har dem använder Lolly ett [reservtypsnitt](/info/fallback-fonts.html), och exportpanelen visar vilket.

Text som inget typsnitt täcker blir en bild i en PDF, EPS eller WMF, och orden går inte att markera eller söka efter. I en SVG är orden kvar som redigerbar text. Exportpanelen listar skriftsystemen. Lägg till ett typsnitt med de bokstäverna för att behålla orden som vektortext.
:::

::: details Ett verktyg inuti en design
En bildruta i Lolly Design kan visa ett annat verktyg, till exempel ett diagram. Diagrammet förblir en vektor i SVG och PDF och blir pixlar i PNG, JPG och WebP. HTML-, Markdown- och TXT-filer utelämnar det inbäddade verktyget.
:::

### Transparens

Markera **Transparent background** i exportpanelen. PNG, WebP, AVIF, SVG, APNG och animerad WebP behåller genomskinligheten, och GIF får en hård kant. JPG och PDF har alltid en bakgrund.

<!--i:eti-crop-->
## Storlek och tryckenheter

Ange bredd, höjd och enhet. I `mm`, `cm`, `in`, `pt` eller `pc` anger du också **DPI**, som är 300 från början. Det här är en A4-sida:

![Måttraden inställd på 210 gånger 297 mm, med DPI-fältet synligt eftersom enheten är fysisk](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Vill du ha en bild med fler detaljer använder du en större bredd och höjd eller en högre DPI.

::: details Vad varje format gör med en tryckstorlek
- **PDF:** en sida i exakt den storleken.
- **PNG, JPG, WebP och TIFF:** pixlarna för den storleken vid den DPI du har angett, med upplösningen sparad i filen.
- **SVG:** tryckenheten, med en viewBox i pixlar.

Ett verktyg utan storleksfält exporterar i sin egen pixelstorlek.
:::

<!--i:eti-stamp-->
## Tryck

En kontorsskrivare behöver en **PDF**. Ett tryckeri behöver en **Print PDF**, som är CMYK. Markera **Marks & bleed** för att lägga till utfall, skärmärken och en färgstrimma, och ange utfallet i millimeter.

::: details Tryckprofiler, svart färg och tryckmärken
**Profil** anger tryckstandarden. Standardvalet är **Coated FOGRA39**, och FOGRA51, SWOP och GRACoL finns i samma meny. En färg i designsystemet som har egna tryckfärgsvärden behåller dem. Andra färger räknas om med Lollys FOGRA39-profil, eller med din egen profil när du väljer dess rad **Embed**. FOGRA51, SWOP och GRACoL använder en standardomräkning.

Gråtoner och svart trycks bara med den svarta plåten, så att liten text blir ren. Svart text övertrycker färgen under, så att en liten förskjutning i pressen inte lämnar någon vit kant.

**Print TIFF** är CMYK-pixlar för ett tryckeri som vill ha en TIFF. Print TIFF och **EPS (CMYK)** använder samma tryckprofil.

**Stämpeldetaljer** trycker datum, verktyg och ditt namn i marginalen. Ett namn med bokstäver som marginalens typsnitt saknar, till exempel arabiska eller kinesiska, ritas som en bild.
:::

::: details Flersidiga PDF:er och utdelningar med anteckningar
Booklet och liknande verktyg gör en PDF med ett omslag, så många sidor som innehållet kräver och en baksida, i A4, US Letter eller A5. De filerna är RGB och har varken skärmärken eller utfallsmärken. I Lolly Design markerar du **Anteckningsutdelning** för att få en stående sida för varje bild med dess talaranteckningar.
:::

::: details Spotfärger som processfärger
Ett designsystem kan ge en färg en spotfärg, till exempel en Pantone- eller HLC-färg. **Print PDF** trycker då färgen med en egen plåt. I Lolly Demo har alla färger en spotfärg utom Sugar, Daylight och Void.

För en fyrfärgsfil markerar du **Skriv ut specialfärger som processfärger** på kortet **Profil**. Varje spotfärg trycks då med cyan, magenta, gult och svart enligt CMYK-värdena i designsystemet. En färg utan CMYK-värden räknas om med tryckprofilen. Rutan är avmarkerad som standard. Den visas bara för **Print PDF**, och bara när designsystemet har en spotfärg.

En finish, till exempel folie, prägling, partiell lack eller stansning, behåller sin egen plåt även när rutan är markerad.

**Print TIFF** och **EPS (CMYK)** har inga spotplåtar, så alla färger trycks som processfärger. En finish trycks i de filerna som en svart form, och kortet **Innan du exporterar** rapporterar ett fel.

I en länk använder du `_spots=process`. På kommandoraden använder du `--spots=process`. [Mer om _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details En finish från grafiken
Kortet **Finish** lägger till en plåt för folie, partiell UV-lack, prägling, djupprägling eller soft touch i **Print PDF**. Välj finish och sedan hela grafiken, dess ljusa områden, dess mörka områden eller en enda färg. **Threshold** anger ljusheten där plåten börjar, från 0 (svart) till 100 (vitt). För en enda färg tar ett högre värde med fler liknande färger.

Grafiken trycks oförändrad och plåten övertrycker. Ett tryckeri som inte kan använda plåten ser helt svart på dess plats. Plåten går ut i utfallet och utelämnar genomskinliga delar av grafiken. När ingen del av grafiken matchar har filen ingen plåt för finish.

Kortet börjar på **Ingen**. Ett designsystem kan också markera en färg som finish, och en fil kan ha båda. Verktyget Finish Preview visar en finish på en bild innan du beställer trycket.

I en länk använder du `_finish=foil:dark:50`. [Tryckfärdiga filer](/info/url-export.html#print-ready-output) har alla alternativ.
:::

::: details Kontroller före och efter exporten
**Innan du exporterar** är ett kort längst ner i panelen. Det visar storlek och utfall, färgtäckningen, antalet plåtar och antalet sidor. Det hindrar aldrig en export. Lolly Design visar alltid kortet, med [egna kontroller](/info/design.html#before-you-export). För tryckkontrollerna slår du på **Preflight för tryck** i **Inställningar → Fler alternativ**. Inställningen är av som standard, och en installation av Lolly Work kan slå på den för sina medlemmar.

**Efter exporten** läser Lolly den färdiga filen och jämför den med dina val: format, storlek, längd, genomskinlighet, CMYK, HDR, Content Credentials och lösenord. Panelen listar varje skillnad. Kommandoraden skriver hela listan med [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [räknar plåtarna och kontrollerar ett tryckjobb](/info/cli-automation.html#preflight-an-export-lolly-preflight) i en terminal.
:::

::: details Kontroller av PDF-tillgänglighet från kommandoraden
För en PDF listar `--export-report` också 32 tillgänglighetskontroller. Resultatet är godkänt, underkänt, ej tillämpligt eller kräver en person. Sex kontroller kräver alltid en person: läsordning, färgkontrast, blinkande innehåll, skript, tidsgränser och upprepade länkar.

Listan visar inte att en PDF uppfyller PDF/UA eller att den går att använda med hjälpmedel. Testa filen med en skärmläsare. En fil som kräver lösenord anges som ej kontrollerad. Vill du kontrollera en PDF som du har fått släpper du filen i [Lolly Verify](/#/verify).
:::

::: details Kostnad från en prislista
Ett kostnadskort kan räkna ut priset för ett tryckjobb från en **prislista**, en JSON-fil med priser från ditt tryckeri. Appen har ingen knapp för att läsa in en. Den kommer från en installations katalog, eller från ett valfritt tillägg som den som kör sin egen server slår på. Utan en prislista visas inget pris. På kommandoraden använder du `--rate-card=<file.json>`.

Varje rad är tryckeriets pris gånger ett antal från Lolly, till exempel `4 plate × €35.00`. Summan visar vem som har lämnat priserna och deras datum.

- När en rad saknar pris finns det **ingen summa**.
- När ett antal är ett maximum visar delsumman **up to**.
- När priserna har slutat gälla ser du bara antal tills du trycker på **Använd de här priserna ändå**.
- När du öppnar en **länk** är priserna dolda tills du ber om dem på den enheten.

Kortet ingår inte i filen, och bara ditt tryckeri kan lämna en offert.
:::

<!--i:eti-pen-->
## Filer som förblir redigerbara i andra appar

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda och andra verktyg exporterar PowerPoint, med en bild för varje sida. En kollega kan redigera texten och formerna och ta ut bilderna.

![Exportpanelen med PowerPoint valt: en presentationsbild per sida, med text och former som förblir redigerbara](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Vad som går att redigera i PowerPoint
- **Text** blir textrutor med samma typsnitt, storlek, färg, vikt och justering.
- **Logotyper och ikoner** är SVG-bilder. Välj **Konvertera till figur** i PowerPoint för att redigera en.
- **Bilder** förblir separata i full upplösning. En beskuren bild behåller den dolda delen. Ett filter eller en blandning blir en del av bilden.
- **Bakgrunder, kantlinjer och linjer** blir former. Cirklar, ellipser och pillerformer från Lolly Design förblir former.

Layouten är ungefärlig. Ett komplext filter eller en komplex mask blir en bild. Alla bilder i presentationen får den första sidans storlek.

Vill du ta in en presentation i Lolly, se [Förnya en presentation](/info/rebrand.html) eller [Importera en design](/info/design-import.html).
:::

::: details Penpot
De flesta verktyg som exporterar SVG exporterar också en **Penpot**-fil (`.penpot`). I Penpot väljer du ett projekt och **Import**. Om du ansluter Penpot till Lolly importerar **Skicka till Penpot** filen åt dig.

- Text, former, banor, gradienter och bilder går att redigera.
- En färg eller ett typsnitt från ditt designsystem är en länkad token. Ändra token, så ändras alla former som använder den.
- Hela designen är en komponent i panelen Assets.
- En komplex illustration eller en levande rityta blir en bild.

Varje rityta från Lolly Design blir en rityta i Penpot. Designsystemets färger, typografier och tokens följer också med. Vill du ta tillbaka en ändrad token importerar du filen i [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument och InDesign
**Lolly Doc Studio** exporterar **Word** (DOCX) och **OpenDocument** (ODT) med stycken och rubriker som du kan redigera. Word-filen använder designsystemets typsnitt och textfärg och den sidstorlek du väljer.

**Lolly Design** exporterar **InDesign IDML (static subset)**: text, rektanglar, ovaler och PNG- eller JPEG-bilder, med ett uppslag för varje rityta. Kontrollera bildlänkarna, typsnitten och radbrytningen i InDesign. Effekter, animation, sammansatta textflöden och former som inte stöds stoppar exporten, och en rapport listar dem. För färdiga original skickar du en PDF.
:::

::: details Tidslinjer: dotLottie och Premiere
Från en tidslinje i Lolly Design gör **dotLottie** en animation som du kan redigera i Lottie-verktyg. [Lottie-animationer](/info/sequence-editor.html#lottie-animations) listar vad filen behåller. **Premiere XML + media** paketerar klippen och deras originalmedia för Premiere. Se [Utbyte med Premiere-XML](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (kurspaket)
Slå på **Utbildning och kurser** i **Inställningar → Fler alternativ**. Välj sedan **Exportera kurs** i ett verktyg, eller för en mapp eller markering i Projekt. I Lolly Design väljer du **SCORM (LMS)** och trycker på **Ladda ner**.

1. Kontrollera innehållet och ordningen.
2. Välj stillbilder, video, ljud eller en nedladdning för varje källa och lägg till lektionstext och beskrivningar.
3. Förhandsgranska kursen.
4. Välj Website, SCORM 1.2, SCORM 2004 4th Edition eller ett experimentellt xAPI-mål och ladda ner ZIP-filen.

Deltagarna måste bekräfta varje obligatorisk lektion och välja Finish. Paketet kräver inget Lolly-konto. Lägg en Website-ZIP på ett webbhotell, eller importera en LMS-ZIP oförändrad, och testa den där innan du delar kursen. [Bygg en kurs](/info/training-creators.html) har hela guiden.
:::

### DXF (skärfiler)

Laserskärare, vinylplottrar och CNC-maskiner läser DXF. En design från Street Map består bara av linjer, så varje väg blir en skärbana.

::: showcase
![En Street Map-rendering av Paris i bläck på gräddvitt - ren linjegrafik, så varje linje klarar vägen till en skärmaskin](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris som sju skärbanor.
:::

::: details Vad en DXF-fil utelämnar
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map och Wordmark exporterar DXF i formatet AutoCAD R12, med konturer i millimeter. Text blir konturer. Varje färg blir den närmaste färgen i AutoCAD Color Index, som ofta styr vad maskinen gör.

Ett foto eller ett filtrerat område har ingen skärbana, så exporten utelämnar området och varnar dig. Använd SVG eller PDF för att behålla bilder. Text som inget typsnitt täcker, inte heller ett [reservtypsnitt](/info/fallback-fonts.html), stoppar exporten med ett meddelande som citerar texten.
:::

<!--i:eti-film-->
## Rörelse och ljud

### Video

Välj **MP4** eller **WebM** och ange sedan **Varaktighet**. **Starta efter** väntar en stund före inspelningen, så att typsnitt och animationer hinner bli klara.

![Tidsinställningarna för en animerad export: Start after, Duration, Motion blur med dess Shutter angle och Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

För en presentation öppnar du menyn Presentera i Lolly Design och väljer **Exportera bilder som video**.

::: details Kvalitet, kodekar, undertexter och musik
- **Kvalitet** har Mindre fil, Balanserad och Bästa kvalitet. **Avancerat** har **Kodek**, **Bildfrekvens**, **Hastighetsläge** och **Kodare**.
- **Rörelseoskärpa** (Av, Utkastkvalitet, Standard eller Hög) gör snabba rörelser oskarpa och exporten långsammare. **Slutarvinkel** bestämmer hur mycket.
- **Spela in live** spelar in förhandsvisningen på skärmen i realtid, där webbläsaren stöder det.
- **Undertexter** lägger till ett **Inbäddat spår** eller **Sidofiler .vtt + .srt** bredvid videon.
- **Ljudspår** lägger till musik som loopar eller slutar med klippet, med toningar och en nivå. **Duck to** sänker musiken medan klippet har ljud.
- **Bilder** spelas var och en i sin egen tid, eller i **Varaktighet** när de inte har någon. Övergången mellan bilder spelas som en övertoning.

När en webbläsare inte kan göra MP4 eller WebM ger en länk som ber om det ena dig det andra. När en lång inspelning tappar bildrutor eller längd visar exportpanelen ändringen. I en länk använder du `vq`, `codec`, `fps`, `seconds` och `wait` ([URL-parametrar](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details En animation som spelas i en webbläsare
**HTML** från ett tidsatt Lolly Design-dokument, eller från Snippet, är en enda fil med reglage för uppspelning, spolning och ljud. Typsnitt, bilder och ljud finns i filen, och den spelas offline. En film med scener har också en meny. En sekvens med ett video-, Lottie- eller 3D-klipp kan inte exporteras som HTML än, så exportera en video.
:::

::: details Stillbilder från en tidsatt komposition
En stillbild från en [Sequence](/info/sequence-editor.html)-tidslinje är bildrutan vid spelhuvudet. Flytta spelhuvudet till det ögonblick du vill ha och exportera sedan.

För flera stillbilder ställer du in **Bildrutor** bredvid storleken, upp till 64. Lolly delar sekvensen i lika stora delar och tar mitten av var och en.

::: figure exporting-contact-sheet
Fyra bildrutor från en sekvens.
:::

PNG, JPG, WebP och SVG kommer i en ZIP: `<name>-01.png`, `-02.png` och så vidare. PDF har en sida för varje stillbild. I en länk använder du [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Undertexter för tv-sändning
Captions exporterar också **TTML** och **SCC**, med samma ord och tider som SRT- och VTT-filerna.

- **TTML** är IMSC1.1 Text Profile med en region längst ner i mitten. Formatet har ingen färg, inget typsnitt och ingen position för varje undertext.
- **SCC** har CEA-608-undertexter av typen pop-on på kanal 1, i 29,97 bilder per sekund med drop-frame-tidkod. Varje undertext bryts vid 32 kolumner och har högst 15 rader. Ett tecken utanför CEA-608-uppsättningarna stoppar exporten, och meddelandet visar tecknet. En undertext som inte hinner läsas in börjar några bildrutor för sent.

Lolly skriver inte undertexter av typen roll-up eller paint-on. SCC har inte kontrollerats i ett sändningsverktyg eller på en hårdvaruavkodare, så testa en fil i ditt eget system först.
:::

### Animerade bilder

Välj **GIF** för chatt och e-post. Det spelas överallt men har få färger. **APNG** och **Animerad WebP** har alla färger och genomskinlighet. Ingen av dem har ljud.

### Ljud

Lolly Audiogram spelar in din röst, eller tar ett klipp som du lägger till, och sparar **MP3**, **WAV**, **M4A** eller **Opus**. När du trimmar en okomprimerad WAV utan ändrad volym och utan toningar behålls originalsamplingarna.

<!--i:eti-copy-->
## Många filer samtidigt

| Du har | Använd |
|---|---|
| En tabell med en rad för varje fil | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) gör en ZIP med färdiga filer |
| Sparat arbete i Projekt | **Rendera markering** eller **Rendera mapp** |
| En ändring för flera designer | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) öppnar dem sida vid sida |

::: details Verktyg med flera sidor
Booklet, Print Sheet, Lolly Doc Studio och Lolly Markdown Slides exporterar PNG, JPG, WebP och SVG som en fil för varje sida, i en ZIP. Print Sheet behåller hela arket och dess skärmärken vid den DPI du anger. Battlecards, i mappen `community` med öppen källkod, gör varje rad i en tabell till en sida i en enda PDF.
:::

<!--i:eti-palette-->
## Färg och HDR

Filer för skärm använder sRGB och filer för tryck använder CMYK. Kortet **HDR** gör dina varumärkesfärger och vit text ljusare på en HDR-skärm, och mörka områden förblir mörka. Kortet är av som standard.

::: details HDR (ljusstarka färger)
Kortet visas för PNG, JPG, AVIF, TIFF, MP4 och WebM. Det har fyra skjutreglage: **Vit** (den ljusaste punkten, 400 till 2000 nits), **Reach** (hur långt in i tonerna ljuset når), **Dark lift** (`0` håller mörka toner mörka) och **Fokus** (färgernas mättnad).

Du ser ljuset i Förhandsvisning, Överblick och Safari på Apple-enheter, eller i Chrome på en HDR-skärm. På en SDR-skärm ser filen ut som vanligt.

::: warning Många plattformar tar bort HDR
En plattform som sparar en ny kopia av din uppladdning kan göra bilden mörk eller urblekt. Använd HDR där du styr över skärmen eller webbplatsen.
:::

I en länk använder du `hdr=1`, eller `hdr=1600-60-0-50` för Vit, Reach, Dark lift och Fokus. På [kommandoraden](/info/cli.html) fungerar `--hdr=1` för PNG och JPG. Vill du behålla HDR-original medan du redigerar, se [Brett färgomfång och HDR](/info/hdr-editing.html). [Mer om hdr](/info/url-parameters.html#more-on-hdr) listar vad varje fil innehåller.
:::

::: details Färgprofiler
- **PNG och JPG:** sRGB, med en inbäddad profil.
- **TIFF:** okomprimerad sRGB.
- **Print PDF:** CMYK, med tryckstandarden i dess output intent.
- **Print TIFF:** CMYK-pixlar, med tryckstandarden i metadata och utan inbäddad profil.
- **SVG:** sRGB.
- **EMF och EPS:** enhetens RGB. **EPS (CMYK)** är enhetens CMYK.
- **DXF:** AutoCAD Color Index.

Båda TIFF-formaten kräver en dator, eftersom en webbläsare i telefonen inte kan visa en TIFF.

SVG, EPS och DXF gör text till konturer. EMF behåller text som Office och Google Presentationer kan redigera, om du inte markerar **Konturmarkera typsnitt**. I en vektor-PDF går text som konturer fortfarande att söka i och kopiera. I en länk väljer du med [`_text`](/info/url-parameters.html#the-file). [Färg i motorn](/info/colour-engine.html) förklarar hur Lolly arbetar med färg.
:::

::: details PDF/X-4 och din egen tryckprofil
Vill du ha en Print PDF som uppfyller PDF/X-4 läser du in en egen CMYK-profil och väljer dess rad **Embed** på kortet **Profil**. Den inbyggda FOGRA39-profilen räknar om färger men bäddas inte in, eftersom den är en nyare version än PDF/X-4 godtar. RGB-grafik som inte gick att räkna om, **Stämpeldetaljer** eller ett starkt lösenord (**Strong**) hindrar också att filen anges som PDF/X-4. [När en Print PDF anges som PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) har detaljerna.
:::

<!--i:eti-badge-check-->
## Vad som registreras i filen

Lolly lägger till uppgifter om hur filen har gjorts. Öppna **Innehållspåståenden** i exportpanelen för att se dem och avmarkera dem du inte vill ha.

::: figure exporting-what-travels
Varje uppgift, dess standardval och dess länkparameter.
:::

::: details Välj en licens för ditt arbete
**Licens** börjar på *Ingen (alla rättigheter förbehållna)*. Du kan välja CC0 1.0, Public Domain Mark 1.0 eller en Creative Commons 4.0-licens (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND eller BY-NC-ND). Licensens namn och en länk till den hamnar i filens metadata och i dess Content Credential. Lolly kontrollerar inte villkoren och ser inte till att de följs. Valet sparas med dokumentet. I en länk använder du `licence=`. Verktyget Claim har ett eget licensfält.
:::

::: details Ursprung och vattenstämpel
**Metadata.** Där formatet har fälten innehåller filen programvaran, källan, verktygets namn och din källangivelse. Inget laddas upp.

**DRAFT-stämpeln.** Ett experimentellt verktyg trycker en synlig stämpel. Avmarkera **Include DRAFT stamp** för att utelämna den.

**Lolly Imprint.** Den här osynliga vattenstämpeln är på som standard i PNG, JPG, JPEG XL, WebP, AVIF, TIFF och BMP och i bilderna som Lolly ritar i en PDF- eller PowerPoint-fil. Den läggs aldrig till i en av dina egna bilder. Den överlever att filen komprimeras om, så [Lolly Verify](/#/verify) kan fortfarande känna igen en kopia. Den är en ledtråd och bevisar inte var en bild kommer ifrån. Den innehåller inga personuppgifter. Avmarkera **Lolly Imprint**, eller använd `imprint=0`. Hur väl den överlever i en omkodad AVIF har inte mätts. [Så fungerar Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Beständig uppgift.** Den andra vattenstämpeln använder formatet TrustMark, som andra verktyg kan läsa. Den är av som standard, eftersom den laddar ner en modell en gång och gör varje export långsammare. Den fungerar för PNG, JPG, WebP, AVIF och TIFF i webbappen. Använd `durable=1` i en länk.
:::

::: details Designsystemposten
Filen registrerar designsystemet, dess publicerade version och [färgvarianten](/info/colourways.html), till exempel *Records: Acme · Colourway: Beach*. Kortet **Designsystem** i **Innehållspåståenden** visar exakt vilka ord det blir innan du exporterar, och Lolly Design listar dem under *Inbäddat i exporter*. Avmarkera kortet för att utelämna posten. Ett designsystems namn kan vara en kunds namn, så läs orden först.

Beskrivningen har också färgvarianten: *”Made with https://lolly.tools : Chart (Beach colourway)”*. Valet av ljust eller mörkt registreras inte.

[Lolly Verify](/#/verify) visar posten som **Designsystem**. *Recreate with these settings* öppnar verktyget igen med samma version och färgvariant. Om enheten inte har det designsystemet öppnas verktyget med ditt aktiva.

De här körningarna utelämnar posten: Lolly Batch, en mapp som exporteras från Projekt och en 3D-samling, och i terminalappen en CSV-batch, en export från Projekt och vyn som renderar allt. Exportera en fil från verktyget för att registrera designsystemet.

I en länk använder du `_madewith=0` för att utelämna posten. På kommandoraden använder du `--no-madewith`. För MCP-servern använder du `madeWith: false`.
:::

::: details Varumärkesfärdigheter, varumärkessidor och partnerföretag i posten
**Varumärkesfärdigheter.** När en agent anger vilka [varumärkesfärdigheter](/info/brand-skills.html) den har följt har posten var och en med dess revision, till exempel *Guided by: acme-brand 1.0*. Lolly testar inte designen mot en färdighet. Listan kommer bara från argumentet `brandSkills` i [MCP-servern](/info/mcp.html), så en design som är gjord i appen har ingen. Texten i en intern färdighet registreras aldrig. En PDF eller JPEG från MCP-servern har listan bara i sin Content Credential, så ange `c2pa` för de filerna.

**Varumärkessida.** Den som publicerar ett designsystem kan lägga till adressen till dess [varumärkessida](/info/brand-page.html#lead-back-from-your-files) i posten. Inställningen är av som standard, och den är också av i ett kopierat eller importerat designsystem. Ett hanterat designsystem behåller adressen som dess ansvariga har angett.

**Partnerföretag.** En design från ett partnerprogram i Lolly Work registrerar företaget, programmet och revisionen av företagets uppgifter, till exempel *Partner: Northwind IT (Resellers, EMEA)*, samt revisionen av dess partnerpaket. Den registrerar ingen person, inga kontaktuppgifter, ingen adress och ingen valuta. Se [Partnerposten i filer](/info/manage/partner-programmes.html#the-partner-record-in-files).

Avmarkera kortet **Designsystem** för att utelämna allt detta.
:::

::: details Var varje format har designsystemposten
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` och `brandPage` i utsagan `tools.lolly.export`.
- **PNG, JPEG, WebP och JXL:** samma värden som `lolly:`-egenskaper i XMP-paketet, i namnrymden `https://lolly.tools/ns/export/1.0/`.
- **SVG:** samma `lolly:`-egenskaper i `<metadata>`-blocket.
- **PDF:** nyckelord, till exempel *Design system: Acme* och *Colourway: Beach*.

HTML, Markdown och CSS har posten bara i sin Content Credential. CSV, JSON, kalenderfiler, EPS, EMF, DXF och BMP kan inte ha en post, så kortet visas inte. En PNG som kommandoraden ritar utan webbläsare har posten bara i sitt intyg.
:::

::: details Content Credentials (C2PA)
En Content Credential är en signerad [C2PA](https://c2pa.org)-post om vad som gjorde filen och när. En senare ändring av filen syns som en bruten post. Kortet **C2PA** är markerat för nästan alla verktyg. Avmarkera kortet, eller använd `c2pa=off` i en länk, för att utelämna intyget. En SVG förlorar då också intyget för grafik inuti den. Lolly signerar på din enhet, och nyckeln lämnar den aldrig.

**Format.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus och FLAC, och vart och ett av dem i en ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, Office-formaten och de andra text- och dataformaten kan inte ha något intyg. Bara Lolly Verify kan läsa intyget i WebM-, OGG- och Opus-filer. Andra läsare behöver få en SVGZ uppackad först.

**Vad ett intyg registrerar**

- Verktyget, appen och tiden, och vilken renderare som ritade en sida i Lolly Design.
- [Designsystemet och färgvarianten](#the-design-system-record).
- Dina inställningar. Menyval, tal, omkopplare och färger registreras som de är. Titlar, namn, anteckningar, länkar och datum som du skriver registreras bara som fingeravtryck, så ingen kan läsa orden i filen.
- Ditt namn och din e-postadress som upphovsperson, bara när **Använd mina uppgifter för att skapa** är på i **Inställningar → Preferenser → Dina uppgifter**.
- Bilder på sidan som har ett eget intyg, och en AI-källa som är registrerad i dem. För Darkroom, Filter och Lolly Asset Export registreras bilden som original.
- [Verk med källangivelse](#source-credits), till exempel emoji, och [sparade låtar](/info/generated-music.html#what-a-track-records) i en video- eller ljudexport. En låts skapare registreras bara när **Använd mina uppgifter för att skapa** är på.
- För ett klipp från [en inspelning](/info/batch.html#start-from-a-recording): inspelningens filnamn och fingeravtryck samt klippets början och slut. Orden, talarna och mappen utelämnas.
- [Ett godkännande](/info/work-approvals.html#review-an-exported-file) från Lolly Work, när ett sådant är registrerat: dess id, datumet och den granskade filens fingeravtryck. Det har inga namn, e-postadresser eller kommentarer.
- För en fil som är gjord från ett [syfte](/info/visual-intent.html#what-goes-in-the-file): syftet, verktyget och språket. Prompten är ett fingeravtryck, om inte personen eller agenten som kör renderingen ber om att orden ska registreras.

**Vad andra ser.** Adobe-appar, `c2patool` och contentcredentials.org/verify kan läsa intyget. De visar signeraren som *unverified*, eftersom nyckeln skapades på din enhet. Vill du signera med en [verifierad identitet](/info/content-credentials-identity.html) registrerar du dig i **Inställningar → Preferenser → Content Credentials**.

För att kontrollera en fil släpper du den på [Lolly Verify](/#/verify) eller kör `lolly validate <file>`. En PDF med lösenord kan inte ha något intyg. Hjälpverktyg som ändrar en av dina egna filer lägger inte till något intyg.
:::

::: details Källkrediter
När en design använder någon annans verk, till exempel en emojiuppsättning, registrerar intyget verket, dess skapare, licensen och vad som har ändrats. Raden **Källkrediter** i **Innehållspåståenden** visar vad varje källa kräver innan du laddar ner. Efter nedladdningen läser Lolly filen för att bekräfta källangivelserna. När en licens ger dig ett val visar ett kort alternativen. Lolly hindrar aldrig nedladdningen. I ett verktyg som ritas som en enda SVG kommer emoji från din enhet och har ingen källangivelse. [Kreativa rättigheter och krediter](/info/creative-rights.html) listar licenserna.
:::

<!--i:eti-lock-->
## Lösenordsskydd

För en PDF eller en ZIP öppnar du **Lösenord** i **Innehållspåståenden** och skriver ett lösenord. För en konfidentiell fil väljer du **Strong: Encrypted AES-256**. **Weak: Simple Password** hindrar bara att någon öppnar filen av en slump.

::: details Vad varje lås omfattar
- **Svag PDF:** 40-bitars RC4, för en RGB-PDF utan tryckmärken eller utfall. Lösenordet måste vara ren ASCII, och bara de första 32 tecknen räknas.
- **Stark PDF:** AES-256 (PDF 2.0), för alla PDF:er, även Print PDF och PDF:er i en batch-ZIP. En Print PDF behåller sin CMYK, sina märken och sin output intent men kan inte anges som PDF/X-4.
- **ZIP:** en ZIP-export, en mapp från Projekt eller en batch. Lösenordet låser alla filer inuti, med ZipCrypto (Weak) eller AES-256 (Strong). En PDF inuti låses också med AES-256.

Ett tomt lösenord betyder inget lås. Lolly skriver aldrig ett inskrivet lösenord i en länk. En länk med `?password=` fungerar en gång, och Lolly tar bort lösenordet från adressen ([mer om password](/info/url-parameters.html#more-on-password)).

Vill du ha ett lösenord på en delningslänk, se [Dela en länk](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopiera, dela eller skicka

- <!--i:photos--> **Kopiera** lägger filen i urklipp. Där en webbläsare inte kan kopiera bilder laddar Lolly ner filen.
- <!--i:folder--> **Keep editable** sparar designen i Projekt så att du kan ändra den senare.
- <!--i:link--> **Dela** gör [en länk eller en .lolly-fil](/info/using.html#sharing-your-work).
- <!--i:upload--> **Skicka till** lägger filen i en tjänst som du har anslutit, till exempel Google Drive.
- <!--i:layers--> **More ways to save and reuse** har **Save to Projects folder…**, **Save output to Assets** och **Make many versions**.

::: details Delningslänkar från Google Drive, Nextcloud, S3, Dropbox och OneDrive
När du har skickat en fil gör **Skapa en delningslänk** en länk i den tjänsten utan en andra uppladdning. **Dela via ditt moln**, i dialogrutan Dela, skickar en `.lolly`-fil och gör dess länk på samma gång. Panelen visar vem som kan öppna länken och när den slutar gälla.

För att sluta dela öppnar du **Länkar du har delat** i dialogrutan Dela. En Nextcloud-länk kan ha ett lösenord och ett slutdatum. En S3-länk gäller i 1 till 7 dagar, och du kan inte avsluta den tidigare. Lolly behåller ingen kopia av filen eller din inloggning på en server. [Integritet](/info/privacy.html#every-network-request-the-app-can-make) listar vad varje tjänst tar emot.
:::

::: details Godkännanden och leverans med Lolly Work (valfritt)
En [organisation som använder Lolly Work](/info/organisation.html) kan välja vilka format och inställningar dess medlemmar ser. Där en fil behöver godkännas ersätter **Begär godkännande** **Ladda ner**.

Lolly Work kan också leverera en fil till S3-, WebDAV- och HTTP-mål, med godkännandesteg, kvitton och en granskningspost. Den leveransen skickar filen till organisationens tjänst. En vanlig nedladdning stannar på din enhet. Operatörer kan läsa [leveransguiden](/info/work-delivery.html) och [CLI-batch och automatisering](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Formatens id:n för länkar och CLI
I en länk använder du `format=png`. På [kommandoraden](/info/cli.html) använder du `--export=png`. [Länkar som gör något när de öppnas](/info/url-export.html#every-format-value) listar alla värden. Kommandoraden godtar också `svgz`, `wmf`, `bmp`, `aac`, `ogg` och `flac`, och paketformaten `rpm` och `tar.gz` lägger filen i ett Linux-paket.
:::
