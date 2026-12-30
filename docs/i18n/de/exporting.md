# Eine Datei exportieren

Drücken Sie **Export**, wählen Sie ein Format und drücken Sie **Herunterladen**. Lolly erstellt die Datei auf Ihrem Gerät.

![Ein Stadtplan-Poster von Brisbane in der Farbvariante Beach. Daneben ist das Export-Panel geöffnet: Dateiname, Format, Größe und ein Vermerk der Farbvariante](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## In vier Schritten exportieren

::: steps
- <!--i:eti-upload--> **Export drücken** Es ist die linke Hälfte der Schaltfläche **Export | Speichern**. Auf dem Smartphone ist es die Schaltfläche **Export**.
- <!--i:eti-file--> **[Format wählen](#pick-a-format)** Das Menü steht neben dem Dateinamen.
- <!--i:eti-crop--> **[Größe festlegen](#size-and-print-units)** Pixel für den Bildschirm, Millimeter für den Druck.
- <!--i:eti-download--> **Herunterladen drücken** Danach [finden Sie die Datei](/info/find-your-work.html#find-a-file-you-downloaded) in Ihren Downloads.
:::

Öffnen Sie eines davon und exportieren Sie eine Kopie.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Ein Format auswählen

| Für | Wählen Sie |
|---|---|
| Einen Bildschirm, eine Nachricht oder eine Folie | **PNG** |
| Eine Seite oder alles, was Sie drucken | **PDF** |
| Ein Logo, das in jeder Größe scharf bleiben muss | **SVG** |

::: figure exporting-format-chooser
Formate für jeden Zweck.
:::

::: details Alle Formate und wofür sie da sind
- **PNG**, **JPG**: ein Bild für jede App. JPG-Dateien sind kleiner, PNG hat keinen Qualitätsverlust
- **WebP**, **AVIF**: ein kleineres Bild für eine Website
- **SVG**: ein Logo oder eine Zeichnung in jeder Größe. Einen Effekt, den SVG nicht zeichnen kann, enthält die Datei als Bild
- **EMF**: eine Zeichnung für PowerPoint, Word oder Google Drawings, mit bearbeitbarem Text
- **EPS**, **EPS (CMYK)**: eine Zeichnung für Illustrator oder eine Druckerei
- **DXF**: Schnittlinien für Lasercutter, Schneideplotter oder CNC-Maschine
- **PDF**: eine Seite, die in ihrer wahren Größe gedruckt wird
- **Print PDF**, **Print TIFF**: CMYK-Dateien für die Druckmaschine
- **PowerPoint**, **Word**, **OpenDocument**: Folien und Dokumente, die andere bearbeiten können
- **Penpot**, **InDesign IDML (static subset)**: ein Layout zum Öffnen in Penpot oder InDesign
- **MP4**, **WebM**: Video
- **GIF**, **APNG**, **Animated WebP**: ein bewegtes Bild ohne Ton
- **Animated SVG**: eine bewegte Zeichnung, die in jeder Größe in Schleife läuft (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: eine Lolly Design-Zeitleiste für Lottie-Tools oder Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: Ton ohne Bild
- **SRT**, **VTT**: Untertitel für einen Videoplayer
- **TTML**, **SCC**: [Untertitel für den Rundfunk](#broadcast-captions)
- **HTML**: eine E-Mail, eine E-Mail-Signatur, eine Webseite oder eine Animation, die im Browser läuft
- **MD**, **TXT**: reiner Text
- **ICS**, **VCF**: ein Kalendertermin oder eine Kontaktkarte
- **CSV**, **JSON**: Daten zur weiteren Verwendung
- **SCORM (LMS)**: [ein Schulungskurs](#scorm-course-packages)
- **ICO**: ein Favicon oder App-Symbol in mehreren Größen
- **ZIP**: mehrere Dateien zusammen, etwa eine [E-Mail mit ihren Bildern](/info/create/email.html)

[Alle Formate, die Lolly öffnen und erstellen kann](/info/formats.html) hat für jedes eine Karte.
:::

::: details Text in einer anderen Sprache
Wenn eine Schrift in Ihrem Designsystem die Buchstaben enthält, zeichnen SVG und PDF sie als Konturen. Wenn keine Schrift sie enthält, verwendet Lolly eine [Ersatzschrift](/info/fallback-fonts.html), und das Export-Panel zeigt, welche.

Text, den keine Schrift abdeckt, wird in einem PDF, EPS oder WMF zum Bild. Diese Wörter lassen sich nicht markieren oder durchsuchen. In einem SVG bleiben sie echter Text. Das Export-Panel listet die Schriftsysteme auf. Fügen Sie eine Schrift mit diesen Buchstaben hinzu, damit die Wörter Vektortext bleiben.
:::

::: details Ein Tool in einem Design
Eine Bildbox in Lolly Design kann ein anderes Tool zeigen, etwa ein Diagramm. Das Diagramm bleibt in SVG und PDF ein Vektor und wird in PNG, JPG und WebP zu Pixeln. HTML-, Markdown- und TXT-Dateien lassen das eingebettete Tool weg.
:::

### Transparenz

Setzen Sie im Export-Panel den Haken bei **Transparent background**. PNG, WebP, AVIF, SVG, APNG und Animated WebP behalten die Transparenz, GIF behält eine harte Kante. JPG und PDF haben immer einen Hintergrund.

<!--i:eti-crop-->
## Größe und Druckeinheiten

Legen Sie Breite, Höhe und Einheit fest. Bei `mm`, `cm`, `in`, `pt` oder `pc` stellen Sie auch die **DPI** ein, die mit 300 beginnen. Das ist eine A4-Seite:

![Die Maßzeile ist auf 210 mal 297 mm eingestellt. Das DPI-Feld wird angezeigt, weil eine physische Einheit gewählt ist](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Für ein Bild mit mehr Details verwenden Sie eine größere Breite und Höhe oder mehr DPI.

::: details Was jedes Format mit einer Druckgröße macht
- **PDF:** eine Seite in genau dieser Größe.
- **PNG, JPG, WebP und TIFF:** die Pixel für diese Größe bei den eingestellten DPI, mit der Auflösung in der Datei.
- **SVG:** die Druckeinheit, mit einer viewBox in Pixeln.

Ein Tool ohne Größenfelder exportiert in seiner eigenen Pixelgröße.
:::

<!--i:eti-stamp-->
## Druck

Ein Bürodrucker braucht ein **PDF**. Eine Druckerei braucht ein **Print PDF** in CMYK. Setzen Sie den Haken bei **Marks & bleed**, um Beschnitt, Schnittmarken und einen Farbkeil hinzuzufügen, und legen Sie den Beschnitt in Millimetern fest.

::: details Druckprofile, schwarze Farbe und Marken
**Profil** legt den Druckstandard fest. Der Standardwert ist **Coated FOGRA39**. FOGRA51, SWOP und GRACoL stehen im selben Menü. Eine Farbe des Designsystems mit eigenen Druckwerten behält diese Werte. Andere Farben werden über Lollys FOGRA39-Profil umgerechnet oder über Ihr eigenes Profil, wenn Sie dessen Zeile **Embed** wählen. FOGRA51, SWOP und GRACoL verwenden eine Standardumrechnung.

Grautöne und Schwarz werden nur auf der Schwarzplatte gedruckt, damit kleine Schrift sauber druckt. Schwarze Schrift überdruckt die Farbe darunter, deshalb hinterlässt ein kleiner Versatz in der Druckmaschine keinen weißen Rand.

**Print TIFF** besteht aus CMYK-Pixeln, für eine Druckerei, die ein TIFF verlangt. Print TIFF und **EPS (CMYK)** verwenden dasselbe Druckprofil.

**Details zum Stempel** druckt Datum, Tool und Ihren Namen in den Rand. Ein Name in Buchstaben, die der Schrift am Rand fehlen, etwa arabisch oder chinesisch, wird als Bild gezeichnet.
:::

::: details Mehrseitige PDFs und Handzettel mit Notizen
Booklet und ähnliche Tools erstellen ein PDF mit Titelseite, so vielen Seiten, wie der Inhalt braucht, und einer Rückseite, in A4, US Letter oder A5. Diese Dateien sind RGB und haben weder Schnittmarken noch Beschnitt. Setzen Sie in Lolly Design den Haken bei **Notizblatt**, um für jede Folie eine Seite im Hochformat mit den Referentennotizen zu erhalten.
:::

::: details Sonderfarben als Prozessfarben
Ein Designsystem kann einer Farbe eine Sonderfarbe geben, etwa eine Pantone- oder HLC-Farbe. Das **Print PDF** druckt diese Farbe auf einer eigenen Platte. In Lolly Demo hat jede Farbe eine Sonderfarbe außer Sugar, Daylight und Void.

Für eine Vierfarbdatei setzen Sie in der Karte **Profil** den Haken bei **Sonderfarben als Prozessfarben drucken**. Jede Sonderfarbe wird dann mit Cyan, Magenta, Gelb und Schwarz gedruckt, mit den CMYK-Werten aus dem Designsystem. Eine Farbe ohne CMYK-Werte wird über das Druckprofil umgerechnet. Der Haken ist standardmäßig nicht gesetzt. Das Kästchen erscheint nur für **Print PDF** und nur, wenn das Designsystem eine Sonderfarbe hat.

Eine Veredelung wie Folie, Hochprägung, partieller Lack oder Stanzung behält auch mit gesetztem Haken ihre eigene Platte.

**Print TIFF** und **EPS (CMYK)** haben keine Sonderfarbplatten, jede Farbe wird also als Prozessfarbe gedruckt. Eine Veredelung wird in diesen Dateien als schwarze Form gedruckt, und die Karte **Bevor Sie exportieren** meldet einen Fehler.

In einem Link verwenden Sie `_spots=process`. In der Befehlszeile verwenden Sie `--spots=process`. [Mehr zu _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Eine Veredelung aus der Grafik
Die Karte **Veredelung** fügt dem **Print PDF** eine Platte für Folie, Spot-UV, Hochprägung, Tiefprägung oder Softtouch hinzu. Wählen Sie die Veredelung und dann die ganze Grafik, ihre hellen Bereiche, ihre dunklen Bereiche oder eine Farbe. **Threshold** legt die Helligkeit fest, bei der die Platte beginnt, von 0 (Schwarz) bis 100 (Weiß). Bei einer Farbe schließt ein höherer Wert mehr ähnliche Farben ein.

Die Grafik wird unverändert gedruckt, und die Platte überdruckt sie. Eine Druckerei, die die Platte nicht verwenden kann, sieht an ihrer Stelle volles Schwarz. Die Platte reicht in den Beschnitt und lässt durchsichtige Teile der Grafik aus. Passt kein Teil der Grafik, hat die Datei keine Veredelungsplatte.

Die Karte beginnt mit **Keine**. Auch ein Designsystem kann eine Farbe als Veredelung kennzeichnen, und eine Datei kann beides haben. Das Tool Finish Preview zeigt eine Veredelung auf einem Bild, bevor Sie den Druck bestellen.

In einem Link verwenden Sie `_finish=foil:dark:50`. [Druckfertige Ausgabe](/info/url-export.html#print-ready-output) beschreibt jede Option.
:::

::: details Prüfungen vor und nach dem Export
**Bevor Sie exportieren** ist eine Karte unten im Panel. Sie zeigt Größe und Beschnitt, den Farbauftrag, die Zahl der Platten und die Zahl der Seiten. Sie verhindert nie einen Export. Lolly Design zeigt die Karte immer, mit [eigenen Prüfungen](/info/design.html#before-you-export). Für die Druckprüfungen schalten Sie **Druck-Preflight** unter **Einstellungen → Weitere Optionen** ein. Druck-Preflight ist standardmäßig aus, und eine Lolly Work-Instanz kann es für ihre Mitglieder einschalten.

**Nach dem Export** liest Lolly die fertige Datei und vergleicht sie mit Ihrer Auswahl: Format, Größe, Länge, Transparenz, CMYK, HDR, Content Credentials und Passwort. Das Panel listet jede Abweichung auf. Die Befehlszeile schreibt mit [`--export-report`](/info/cli-rendering.html) die ganze Liste.

`lolly preflight` [zählt die Platten und prüft einen Druckauftrag](/info/cli-automation.html#preflight-an-export-lolly-preflight) im Terminal.
:::

::: details PDF-Barrierefreiheit über die Befehlszeile prüfen
Für ein PDF listet `--export-report` auch 32 Prüfungen zur Barrierefreiheit auf. Das Ergebnis lautet bestanden, nicht bestanden, nicht zutreffend oder von einem Menschen zu prüfen. Sechs Prüfungen braucht immer ein Mensch: Lesereihenfolge, Farbkontrast, Blinken, Skripte, Zeitlimits und wiederholte Links.

Die Liste zeigt nicht, dass ein PDF PDF/UA erfüllt oder dass Menschen es mit assistiven Technologien verwenden können. Testen Sie die Datei mit einem Screenreader. Eine Datei, die ein Passwort braucht, steht als nicht geprüft in der Liste. Um ein erhaltenes PDF zu prüfen, legen Sie die Datei in [Lolly Verify](/#/verify) ab.
:::

::: details Kosten aus einer Preisliste
Eine Kostenkarte kann den Preis eines Druckauftrags aus einer **Preisliste** berechnen, einer JSON-Datei Ihrer Druckerei. In der App gibt es keine Schaltfläche, um eine zu laden. Sie kommt aus dem Katalog einer Instanz oder aus einer optionalen Erweiterung, die Selbsthoster einschalten. Ohne Preisliste wird kein Preis angezeigt. In der Befehlszeile verwenden Sie `--rate-card=<file.json>`.

Jede Zeile ist der Preis Ihrer Druckerei mal einer Anzahl von Lolly, etwa `4 plate × €35.00`. Bei der Summe steht, wer die Preise herausgegeben hat und von wann sie sind.

- Wenn eine Zeile keinen Preis hat, gibt es **keine Summe**.
- Wenn eine Anzahl ein Höchstwert ist, steht bei der Zwischensumme **up to**.
- Nach Ablauf der Preise sehen Sie nur die Anzahl, bis Sie **Diese Preise trotzdem verwenden** drücken.
- Wenn Sie einen **Link** öffnen, bleiben Preise ausgeblendet, bis Sie sie auf diesem Gerät anfordern.

Die Karte gehört nicht zur Datei, und nur Ihre Druckerei kann ein Angebot machen.
:::

<!--i:eti-pen-->
## Dateien, die anderswo bearbeitbar bleiben

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda und andere Tools exportieren PowerPoint, mit einer Folie für jede Seite. Andere können Text und Formen bearbeiten und Bilder herausnehmen.

![Das Exportpanel mit ausgewähltem PowerPoint: eine Folie pro Seite, Text und Formen bleiben bearbeitbar](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Was in PowerPoint bearbeitbar bleibt
- **Text** wird zu Textfeldern mit derselben Schrift, Größe, Farbe, Stärke und Ausrichtung.
- **Logos und Symbole** sind SVG-Bilder. Um eines zu bearbeiten, wählen Sie in PowerPoint **In Form konvertieren**.
- **Bilder** bleiben einzeln und in voller Auflösung. Ein beschnittenes Bild behält den verborgenen Teil. Ein Filter oder eine Mischung wird Teil des Bildes.
- **Hintergründe, Rahmen und Linien** werden zu Formen. Kreise, Ellipsen und Pillen aus Lolly Design bleiben Formen.

Das Layout ist angenähert. Ein komplexer Filter oder eine Maske wird zum Bild. Alle Folien haben die Größe der ersten Seite.

Wie Sie eine Präsentation nach Lolly holen, steht unter [Eine Präsentation umstellen](/info/rebrand.html) und [Ein Design importieren](/info/design-import.html).
:::

::: details Penpot
Die meisten Tools, die SVG exportieren, exportieren auch eine **Penpot**-Datei (`.penpot`). Wählen Sie in Penpot ein Projekt und dann **Import**. Wenn Sie Penpot mit Lolly verbinden, importiert **An Penpot senden** die Datei für Sie.

- Text, Formen, Pfade, Verläufe und Bilder bleiben bearbeitbar.
- Eine Farbe oder Schrift aus Ihrem Designsystem ist ein verknüpftes Token. Ändern Sie das Token, ändert sich jede Form, die es verwendet.
- Das ganze Design ist eine Komponente im Assets-Panel.
- Eine komplexe Illustration oder Live-Arbeitsfläche wird zum Bild.

Jeder Rahmen aus Lolly Design wird zu einem Board. Auch Farben, Typografien und Tokens des Designsystems kommen mit. Um ein geändertes Token zurückzuholen, importieren Sie die Datei in [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument und InDesign
**Lolly Doc Studio** exportiert **Word** (DOCX) und **OpenDocument** (ODT) mit bearbeitbaren Absätzen und Überschriften. Die Word-Datei verwendet die Schriften und die Textfarbe des Designsystems und das gewählte Seitenformat.

**Lolly Design** exportiert **InDesign IDML (static subset)**: Text, Rechtecke, Ovale und PNG- oder JPEG-Bilder, mit einem Druckbogen für jedes Artboard. Prüfen Sie in InDesign die Bildverknüpfungen, die Schriften und den Textumbruch. Effekte, Animation, zusammengesetzte Textabschnitte und nicht unterstützte Formen stoppen den Export, und ein Bericht listet sie auf. Fertige Grafiken senden Sie als PDF.
:::

::: details Zeitleisten: dotLottie und Premiere
**dotLottie** macht aus einer Lolly Design-Zeitleiste eine Animation, die Sie in Lottie-Tools bearbeiten können. [Lottie-Animationen](/info/sequence-editor.html#lottie-animations) listet auf, was die Datei behält. **Premiere XML + media** packt die Clips und ihre Originalmedien für Premiere. Siehe [Premiere-XML-Austausch](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (Kurspakete)
Schalten Sie **Schulung und Kurse** unter **Einstellungen → Weitere Optionen** ein. Wählen Sie dann **Kurs exportieren** in einem Tool oder für einen Ordner oder eine Auswahl in „Projekte“. In Lolly Design wählen Sie **SCORM (LMS)** und drücken **Herunterladen**.

1. Prüfen Sie Inhalt und Reihenfolge.
2. Wählen Sie für jede Quelle Standbilder, Video, Audio oder einen Download, und fügen Sie Lektionstext und Beschreibungen hinzu.
3. Sehen Sie sich den Kurs in der Vorschau an.
4. Wählen Sie Website, SCORM 1.2, SCORM 2004 4th Edition oder ein experimentelles xAPI-Ziel, und laden Sie die ZIP herunter.

Lernende müssen jede Pflichtlektion bestätigen und den Kurs beenden. Das Paket braucht kein Lolly-Konto. Legen Sie eine Website-ZIP auf einen Webhost, oder importieren Sie eine LMS-ZIP unverändert, und testen Sie sie dort, bevor Sie den Kurs teilen. Die vollständige Anleitung steht unter [Einen Kurs erstellen](/info/training-creators.html).
:::

### DXF (Schneidedateien)

Lasercutter, Schneideplotter und CNC-Maschinen lesen DXF. Ein Design aus Street Map besteht nur aus Konturen, deshalb wird jede Straße zu einem Schnittpfad.

::: showcase
![Ein Street Map-Rendering von Paris in Tintenfarbe auf Creme - reine Liniengrafik, sodass jeder Strich den Weg zur Schneidemaschine übersteht](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris als sieben Schnittpfade.
:::

::: details Was eine DXF-Datei weglässt
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map und Wordmark exportieren DXF im Format AutoCAD R12, mit Konturen in Millimetern. Text wird zu Konturen. Jede Farbe wird zur nächstliegenden Farbe im AutoCAD Color Index, die oft den Arbeitsgang der Maschine bestimmt.

Ein Foto oder ein Bereich mit Filter hat keinen Schnittpfad. Der Export lässt den Bereich weg und warnt Sie. Verwenden Sie SVG oder PDF, um Bilder zu behalten. Text, den keine Schrift abdeckt, auch keine [Ersatzschrift](/info/fallback-fonts.html), stoppt den Export mit einer Meldung, die den Text nennt.
:::

<!--i:eti-film-->
## Bewegung und Ton

### Video

Wählen Sie **MP4** oder **WebM** und legen Sie dann die **Dauer** fest. **Start nach** wartet vor der Aufnahme einen Moment, damit Schriften und Animationen bereit sind.

![Die Zeiteinstellungen für einen animierten Export: Start after, Duration, Motion blur mit seinem Shutter angle und Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Für eine Präsentation öffnen Sie in Lolly Design das Menü „Präsentieren“ und wählen **Folien als Video exportieren**.

::: details Qualität, Codecs, Untertitel und Musik
- **Qualität** hat „Kleinere Datei“, „Ausgewogen“ und „Beste Qualität“. **Erweitert** hat **Codec**, **Bildrate**, **Ratenmodus** und **Encoder**.
- **Bewegungsunschärfe** (Aus, Entwurfsqualität, Standard oder Hoch) macht schnelle Bewegungen unscharf und den Export langsamer. **Verschlusswinkel** legt fest, wie stark.
- **Live aufnehmen** nimmt die Vorschau auf Ihrem Bildschirm in Echtzeit auf, wenn der Browser das unterstützt.
- **Untertitel** fügt eine **Eingebettete Spur** hinzu oder **Sidecar .vtt + .srt** neben dem Video.
- **Audiospur** fügt Musik hinzu, die in Schleife läuft oder mit dem Clip endet, mit Blenden und Lautstärke. **Duck to** senkt die Musik ab, solange der Clip Ton hat.
- **Folien** laufen jeweils für ihre eigene Zeit oder, wenn sie keine haben, für die **Dauer**. Der Folienübergang läuft als Überblendung.

Wenn ein Browser MP4 oder WebM nicht erstellen kann, liefert ein Link, der eines davon verlangt, das andere. Wenn eine lange Aufnahme Bilder oder Länge verliert, zeigt das Export-Panel die Änderung. In einem Link verwenden Sie `vq`, `codec`, `fps`, `seconds` und `wait` ([URL-Parameter](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Eine Animation, die im Browser läuft
**HTML** aus einem Lolly Design-Dokument mit Zeitleiste oder aus Snippet ist eine einzige Datei mit Steuerelementen für Wiedergabe, Position und Ton. Schriften, Bilder und Ton stecken darin, und die Datei läuft offline. Ein Film mit Szenen hat auch ein Menü. Eine Sequenz mit einem Video-, Lottie- oder 3D-Clip lässt sich noch nicht als HTML exportieren, exportieren Sie dann ein Video.
:::

::: details Standbilder aus einer Komposition mit Zeitleiste
Ein Standbild aus einer [Sequence](/info/sequence-editor.html)-Zeitleiste ist das Bild am Abspielkopf. Bewegen Sie den Abspielkopf an die gewünschte Stelle, und exportieren Sie dann.

Für mehrere Standbilder stellen Sie neben der Größe **Einzelbilder** ein, bis zu 64. Lolly teilt die Sequenz in gleiche Teile und nimmt von jedem die Mitte.

::: figure exporting-contact-sheet
Vier Bilder aus einer Sequenz.
:::

PNG, JPG, WebP und SVG kommen in einer ZIP: `<name>-01.png`, `-02.png` und so weiter. PDF hat eine Seite für jedes Standbild. In einem Link verwenden Sie [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Untertitel für den Rundfunk
Captions exportiert auch **TTML** und **SCC**, mit denselben Wörtern und Zeiten wie die SRT- und VTT-Dateien.

- **TTML** ist das IMSC1.1 Text Profile mit einem Bereich unten in der Mitte. Farbe, Schrift oder Position einzelner Untertitel gibt es nicht.
- **SCC** enthält CEA-608-Pop-on-Untertitel auf Kanal 1, mit 29,97 Bildern pro Sekunde und Drop-Frame-Timecode. Jeder Untertitel bricht bei 32 Spalten um und hat höchstens 15 Zeilen. Ein Zeichen außerhalb der CEA-608-Zeichensätze stoppt den Export, und die Meldung zeigt das Zeichen. Ein Untertitel, der nicht rechtzeitig geladen werden kann, beginnt ein paar Bilder später.

Lolly schreibt keine Roll-up- oder Paint-on-Untertitel. SCC wurde noch nicht in einem Rundfunk-Tool oder mit einem Hardware-Decoder geprüft. Testen Sie deshalb zuerst eine Datei in Ihrem eigenen System.
:::

### Animierte Bilder

Wählen Sie **GIF** für Chat und E-Mail. Es läuft überall, hat aber wenige Farben. **APNG** und **Animiertes WebP** haben alle Farben und Transparenz. Ton hat keines davon.

### Audio

Lolly Audiogram nimmt Ihre Stimme auf oder übernimmt einen Clip, den Sie hinzufügen, und speichert **MP3**, **WAV**, **M4A** oder **Opus**. Wenn Sie ein unkomprimiertes WAV nur kürzen, mit unveränderter Lautstärke und ohne Blenden, bleiben die originalen Samples erhalten.

<!--i:eti-copy-->
## Viele Dateien auf einmal

| Sie haben | Verwenden Sie |
|---|---|
| Eine Tabelle mit einer Zeile für jede Datei | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) erstellt eine ZIP mit fertigen Dateien |
| Gespeicherte Arbeit in „Projekte“ | **Auswahl rendern** oder **Ordner rendern** |
| Eine Änderung für mehrere Designs | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) öffnet sie nebeneinander |

::: details Tools mit mehreren Seiten
Booklet, Print Sheet, Lolly Doc Studio und Lolly Markdown Slides exportieren PNG, JPG, WebP und SVG als eine Datei für jede Seite, in einer ZIP. Print Sheet behält den ganzen Bogen und seine Schnittmarken bei den eingestellten DPI. Battlecards im quelloffenen Ordner `community` macht aus jeder Tabellenzeile eine Seite eines PDFs.
:::

<!--i:eti-palette-->
## Farbe und HDR

Dateien für den Bildschirm verwenden sRGB, Dateien für den Druck CMYK. Die Karte **HDR** macht Ihre Markenfarben und weißen Text auf einem HDR-Bildschirm heller, und dunkle Bereiche bleiben dunkel. Die Karte ist standardmäßig ausgeschaltet.

::: details HDR (leuchtende Farben)
Die Karte erscheint für PNG, JPG, AVIF, TIFF, MP4 und WebM. Sie hat vier Regler: **Weiß** (der hellste Punkt, 400 bis 2000 Nits), **Reach** (wie weit das Leuchten in die Tonwerte reicht), **Dark lift** (`0` hält Dunkles dunkel) und **Fokus** (Farbsättigung).

Das Leuchten sehen Sie auf Apple-Geräten in Vorschau, Quick Look und Safari oder in Chrome auf einem HDR-Monitor. Auf einem SDR-Bildschirm sieht die Datei normal aus.

::: warning Viele Plattformen entfernen HDR
Eine Plattform, die Ihren Upload neu speichert, kann das Bild dunkel oder ausgewaschen aussehen lassen. Verwenden Sie HDR, wo Sie den Bildschirm oder die Website kontrollieren.
:::

In einem Link verwenden Sie `hdr=1`, oder `hdr=1600-60-0-50` für Weiß, Reach, Dark lift und Fokus. In der [Befehlszeile](/info/cli.html) funktioniert `--hdr=1` für PNG und JPG. Wie HDR-Originale beim Bearbeiten erhalten bleiben, steht unter [Bearbeitung mit weitem Farbraum und HDR](/info/hdr-editing.html). [Mehr zu hdr](/info/url-parameters.html#more-on-hdr) listet auf, was jede Datei enthält.
:::

::: details Farbprofile
- **PNG und JPG:** sRGB, mit eingebettetem Profil.
- **TIFF:** unkomprimiertes sRGB.
- **Print PDF:** CMYK, mit dem Druckstandard im Output Intent.
- **Print TIFF:** CMYK-Pixel, mit dem Druckstandard in den Metadaten und ohne eingebettetes Profil.
- **SVG:** sRGB.
- **EMF und EPS:** Geräte-RGB. **EPS (CMYK)** ist Geräte-CMYK.
- **DXF:** der AutoCAD Color Index.

Beide TIFF-Formate brauchen einen Computer, weil ein Browser auf dem Smartphone keines anzeigen kann.

SVG, EPS und DXF wandeln Text in Konturen um. EMF behält Text, den Office und Google Slides bearbeiten können, solange Sie den Haken bei **Schriften in Konturen umwandeln** nicht setzen. In einem Vektor-PDF lässt sich Text in Konturen weiterhin durchsuchen und kopieren. In einem Link wählen Sie mit [`_text`](/info/url-parameters.html#the-file). [Farbe in der Engine](/info/colour-engine.html) erklärt, wie Lolly mit Farbe arbeitet.
:::

::: details PDF/X-4 und Ihr eigenes Druckprofil
Für ein Print PDF nach PDF/X-4 laden Sie ein eigenes CMYK-Profil und wählen in der Karte **Profil** dessen Zeile **Embed**. Das eingebaute FOGRA39-Profil rechnet Farben um, wird aber nicht eingebettet, weil es eine neuere Version ist, als PDF/X-4 zulässt. Auch RGB-Grafiken, die sich nicht umrechnen ließen, **Details zum Stempel** oder ein Passwort der Stufe **Strong** verhindern die Angabe PDF/X-4. Mehr dazu steht unter [Wann ein Print PDF PDF/X-4 angibt](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4).
:::

<!--i:eti-badge-check-->
## Was die Datei festhält

Lolly hält in der Datei fest, wie sie entstanden ist. Öffnen Sie **Inhaltsangaben** im Export-Panel, um diese Angaben zu sehen, und entfernen Sie den Haken bei denen, die Sie nicht möchten.

::: figure exporting-what-travels
Jede Angabe mit ihrem Standard und ihrem Linkparameter.
:::

::: details Eine Lizenz für Ihre Arbeit wählen
**Lizenz** steht zuerst auf *Keine (alle Rechte vorbehalten)*. Sie können CC0 1.0, die Public Domain Mark 1.0 oder eine Creative-Commons-4.0-Lizenz wählen (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND oder BY-NC-ND). Der Name und ein Link zur Lizenz kommen in die Metadaten der Datei und in ihr Content Credential. Lolly prüft die Bedingungen nicht und setzt sie nicht durch. Die Auswahl wird mit dem Dokument gespeichert. In einem Link verwenden Sie `licence=`. Das Tool Claim hat ein eigenes Lizenzfeld.
:::

::: details Herkunft und Wasserzeichen
**Metadaten.** Wo das Format die Felder hat, enthält die Datei die Software, die Quelle, den Namen des Tools und Ihre Nennung. Nichts wird hochgeladen.

**DRAFT-Stempel.** Ein experimentelles Tool druckt einen sichtbaren Stempel. Entfernen Sie den Haken bei **Include DRAFT stamp**, um den Stempel wegzulassen.

**Lolly Imprint.** Dieses unsichtbare Wasserzeichen ist standardmäßig eingeschaltet, in PNG, JPG, JPEG XL, WebP, AVIF, TIFF und BMP und in den Bildern, die Lolly in eine PDF- oder PowerPoint-Datei zeichnet. Einem Bild von Ihnen wird es nie hinzugefügt. Es übersteht erneute Komprimierung, daher kann [Lolly Verify](/#/verify) eine Kopie weiterhin erkennen. Es ist ein Hinweis und beweist nicht, woher ein Bild stammt. Personenbezogene Daten enthält es nicht. Entfernen Sie den Haken bei **Lolly Imprint**, oder verwenden Sie `imprint=0`. Ob es in einem neu kodierten AVIF erhalten bleibt, wurde nicht gemessen. [So funktioniert das Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Dauerhafter Nachweis.** Dieses zweite Wasserzeichen verwendet das TrustMark-Format, das andere Tools lesen können. Es ist standardmäßig ausgeschaltet, weil es einmal ein Modell herunterlädt und jeden Export langsamer macht. Es funktioniert für PNG, JPG, WebP, AVIF und TIFF in der Web-App. In einem Link verwenden Sie `durable=1`.
:::

::: details Der Designsystem-Eintrag
Die Datei hält das Designsystem, seine veröffentlichte Version und die [Farbvariante](/info/colourways.html) fest, etwa *Records: Acme · Colourway: Beach*. Die Karte **Designsystem** unter **Inhaltsangaben** zeigt vor dem Export den genauen Wortlaut, und Lolly Design führt ihn unter *In Exporte eingebettet* auf. Entfernen Sie den Haken der Karte, um den Eintrag wegzulassen. Der Name eines Designsystems kann der Name eines Kunden sein, lesen Sie den Wortlaut also vorher.

Auch die Beschreibung enthält die Farbvariante: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Die Wahl zwischen Hell und Dunkel wird nicht festgehalten.

[Lolly Verify](/#/verify) zeigt den Eintrag als **Designsystem**. *Recreate with these settings* öffnet das Tool wieder mit derselben Version und Farbvariante. Wenn dieses Gerät das Designsystem nicht hat, öffnet sich das Tool mit Ihrem aktiven.

Diese Durchläufe lassen den Eintrag weg: Lolly Batch, ein aus „Projekte“ exportierter Ordner und eine 3D-Sammlung, in der Terminal-App ein CSV-Batch, ein Export aus „Projekte“ und die Ansicht, die alles rendert. Um das Designsystem festzuhalten, exportieren Sie eine einzelne Datei aus dem Tool.

In einem Link lässt `_madewith=0` den Eintrag weg, in der Befehlszeile `--no-madewith` und beim MCP-Server `madeWith: false`.
:::

::: details Marken-Skills, Markenseiten und Partnerunternehmen im Eintrag
**Marken-Skills.** Wenn ein Agent die [Marken-Skills](/info/brand-skills.html) angibt, denen er gefolgt ist, enthält der Eintrag jeden mit seiner Revision, etwa *Guided by: acme-brand 1.0*. Lolly prüft das Design nicht anhand eines Skills. Die Liste stammt nur aus dem Argument `brandSkills` des [MCP-Servers](/info/mcp.html), ein in der App erstelltes Design hat also keine. Der Text eines internen Skills wird nie festgehalten. Ein PDF oder JPEG vom MCP-Server behält die Liste nur in seinem Content Credential, übergeben Sie für diese Dateien also `c2pa`.

**Markenseite.** Wer ein Designsystem veröffentlicht, kann dem Eintrag die Adresse seiner [Markenseite](/info/brand-page.html#lead-back-from-your-files) hinzufügen. Die Einstellung ist standardmäßig aus, und bei einem kopierten oder importierten Designsystem ist sie ebenfalls aus. Ein verwaltetes Designsystem behält die Adresse, die sein Manager festgelegt hat.

**Partnerunternehmen.** Ein Design aus einem Partnerprogramm von Lolly Work hält das Unternehmen, das Programm und die Revision der Unternehmensangaben fest, etwa *Partner: Northwind IT (Resellers, EMEA)*, dazu die Revision seines Partner-Kits. Personen, Kontaktdaten, Adresse oder Währung hält es nicht fest. Siehe [Der Partnereintrag in Dateien](/info/manage/partner-programmes.html#the-partner-record-in-files).

Entfernen Sie den Haken der Karte **Designsystem**, um all dies wegzulassen.
:::

::: details Wo jedes Format den Designsystem-Eintrag aufbewahrt
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` und `brandPage` in der Assertion `tools.lolly.export`.
- **PNG, JPEG, WebP und JXL:** dieselben Werte als `lolly:`-Eigenschaften im XMP-Paket, im Namensraum `https://lolly.tools/ns/export/1.0/`.
- **SVG:** dieselben `lolly:`-Eigenschaften im `<metadata>`-Block.
- **PDF:** Schlüsselwörter wie *Design system: Acme* und *Colourway: Beach*.

HTML, Markdown und CSS bewahren den Eintrag nur in ihrem Content Credential auf. CSV, JSON, Kalenderdateien, EPS, EMF, DXF und BMP können keinen Eintrag aufnehmen, deshalb erscheint die Karte dort nicht. Ein PNG, das die Befehlszeile ohne Browser zeichnet, behält den Eintrag nur in seinem Credential.
:::

::: details Content Credentials (C2PA)
Ein Content Credential ist ein signierter [C2PA](https://c2pa.org)-Eintrag darüber, womit und wann die Datei erstellt wurde. Eine spätere Änderung an der Datei zeigt sich als ungültiger Eintrag. Die Karte **C2PA** ist bei fast jedem Tool angehakt. Entfernen Sie den Haken, oder verwenden Sie `c2pa=off` in einem Link, um das Credential wegzulassen. Ein SVG verliert dann auch das Credential enthaltener Grafiken. Lolly signiert auf Ihrem Gerät, und der Schlüssel verlässt das Gerät nie.

**Formate.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus und FLAC, und jedes davon in einer ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, die Office-Formate und die übrigen Text- und Datenformate können keines haben. Nur Lolly Verify kann das Credential in WebM-, OGG- und Opus-Dateien lesen. Für andere Programme muss ein SVGZ zuerst entpackt werden.

**Was ein Credential festhält**

- Das Tool, die App und die Uhrzeit, und welcher Renderer eine Lolly Design-Seite gezeichnet hat.
- Das [Designsystem und die Farbvariante](#the-design-system-record).
- Ihre Einstellungen. Menüauswahlen, Zahlen, Schalter und Farben werden so festgehalten, wie sie sind. Titel, Namen, Notizen, Links und Daten, die Sie eingeben, werden nur als Fingerabdruck festgehalten, sodass niemand die Wörter in der Datei lesen kann.
- Ihr Name und Ihre E-Mail-Adresse als Urheber, nur wenn **Meine Daten zum Erstellen verwenden** unter **Einstellungen → Präferenzen → Ihre Angaben** eingeschaltet ist.
- Bilder auf der Seite, die ein eigenes Credential haben, und eine darin festgehaltene KI-Quelle. Bei Darkroom, Filter und Lolly Asset Export wird das Bild als Original festgehalten.
- [Genannte Werke](#source-credits), etwa Emoji, und [gespeicherte Stücke](/info/generated-music.html#what-a-track-records) in einem Video- oder Audioexport. Wer ein Stück erstellt hat, wird nur festgehalten, wenn **Meine Daten zum Erstellen verwenden** eingeschaltet ist.
- Bei einem Clip aus [einer Aufnahme](/info/batch.html#start-from-a-recording): Dateiname und Fingerabdruck der Aufnahme sowie Anfang und Ende des Schnitts. Die Wörter, die Sprecher und der Ordner bleiben draußen.
- [Eine Freigabe](/info/work-approvals.html#review-an-exported-file) aus Lolly Work, wenn eine vorliegt: ihre ID, das Datum und der Fingerabdruck der geprüften Datei. Namen, E-Mail-Adressen und Kommentare enthält sie nicht.
- Bei einer Datei aus einem [Zweck](/info/visual-intent.html#what-goes-in-the-file): Zweck, Tool und Sprache. Der Prompt ist ein Fingerabdruck, außer die Person oder der Agent, der rendert, lässt die Wörter ausdrücklich festhalten.

**Was andere sehen.** Adobe-Apps, `c2patool` und contentcredentials.org/verify können das Credential lesen. Sie zeigen den Unterzeichner als *nicht verifiziert*, weil der Schlüssel auf Ihrem Gerät erstellt wurde. Um mit einer [verifizierten Identität](/info/content-credentials-identity.html) zu signieren, registrieren Sie sich unter **Einstellungen → Präferenzen → Content Credentials**.

Um eine Datei zu prüfen, legen Sie sie in [Lolly Verify](/#/verify) ab oder führen `lolly validate <file>` aus. Ein PDF mit Passwort kann kein Credential haben. Utilities, die eine Ihrer eigenen Dateien ändern, fügen kein Credential hinzu.
:::

::: details Quellenangaben
Wenn ein Design die Arbeit anderer verwendet, etwa ein Emoji-Set, hält das Credential das Werk, seinen Urheber, die Lizenz und die Änderungen fest. Die Zeile **Quellenangaben** unter **Inhaltsangaben** zeigt vor dem Herunterladen, was jede Quelle verlangt. Nach dem Herunterladen liest Lolly die Datei und bestätigt die Nennungen. Lässt Ihnen eine Lizenz die Wahl, zeigt eine Karte die Möglichkeiten. Lolly verhindert nie das Herunterladen. In einem Tool, das als ein einziges SVG gezeichnet wird, kommen Emoji von Ihrem Gerät und haben keine Nennung. [Kreativrechte und Credits](/info/creative-rights.html) listet die Lizenzen auf.
:::

<!--i:eti-lock-->
## Passwortschutz

Für ein PDF oder eine ZIP öffnen Sie **Passwort** unter **Inhaltsangaben** und geben ein Passwort ein. Für eine vertrauliche Datei wählen Sie **Strong: Encrypted AES-256**. **Weak: Simple Password** verhindert nur beiläufiges Öffnen.

::: details Was jeder Schutz abdeckt
- **Schwacher Schutz, PDF:** 40-Bit-RC4, für ein RGB-PDF ohne Druckmarken und Beschnitt. Das Passwort muss reines ASCII sein, und nur die ersten 32 Zeichen zählen.
- **Starker Schutz, PDF:** AES-256 (PDF 2.0), für jedes PDF, auch Print PDFs und PDFs in einer Batch-ZIP. Ein Print PDF behält CMYK, Marken und Output Intent, kann aber nicht PDF/X-4 angeben.
- **ZIP:** ein ZIP-Export, ein Ordner aus „Projekte“ oder ein Batch. Das Passwort sperrt jede Datei darin, mit ZipCrypto (schwach) oder AES-256 (stark). Ein PDF darin wird zusätzlich mit AES-256 gesperrt.

Ein leeres Passwort bedeutet: kein Schutz. Lolly schreibt ein eingegebenes Passwort nie in einen Link. Ein Link mit `?password=` funktioniert einmal, und Lolly entfernt das Passwort aus der Adresse ([mehr zu password](/info/url-parameters.html#more-on-password)).

Wie Sie einen Freigabelink mit einem Passwort schützen, steht unter [Einen Link teilen](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopieren, teilen oder senden

- <!--i:photos--> **Kopieren** legt die Datei in Ihre Zwischenablage. Wenn ein Browser keine Bilder kopieren kann, lädt Lolly die Datei herunter.
- <!--i:folder--> **Keep editable** speichert das Design in „Projekte“, damit Sie es später ändern können.
- <!--i:link--> **Teilen** erstellt [einen Link oder eine .lolly-Datei](/info/using.html#sharing-your-work).
- <!--i:upload--> **Senden an** legt die Datei in einem Dienst ab, den Sie verbunden haben, etwa Google Drive.
- <!--i:layers--> **More ways to save and reuse** enthält **Save to Projects folder…**, **Save output to Assets** und **Make many versions**.

::: details Freigabelinks aus Google Drive, Nextcloud, S3, Dropbox und OneDrive
Nachdem Sie eine Datei gesendet haben, erstellt **Freigabelink erstellen** einen Link in diesem Dienst, ohne zweiten Upload. **Über Ihre Cloud teilen** im Teilen-Fenster sendet eine `.lolly`-Datei und erstellt zugleich ihren Link. Das Panel zeigt, wer den Link öffnen kann und wann er abläuft.

Um das Teilen zu beenden, öffnen Sie im Teilen-Fenster **Ihre freigegebenen Links**. Ein Nextcloud-Link kann ein Passwort und ein Ablaufdatum haben. Ein S3-Link gilt 1 bis 7 Tage und lässt sich nicht vorher beenden. Lolly speichert weder die Datei noch Ihre Anmeldung auf einem Server. [Datenschutz](/info/privacy.html#every-network-request-the-app-can-make) listet auf, was jeder Dienst erhält.
:::

::: details Freigaben und Lieferung mit Lolly Work (optional)
Eine [Organisation, die Lolly Work verwendet](/info/organisation.html), kann die Formate und Einstellungen auswählen, die ihre Mitglieder sehen. Wo eine Datei eine Freigabe braucht, ersetzt **Freigabe anfordern** die Schaltfläche **Herunterladen**.

Lolly Work kann eine Datei auch an S3-, WebDAV- und HTTP-Ziele liefern, mit Freigabeschritten, Belegen und Prüfprotokoll. Diese Lieferung sendet die Datei an den Dienst der Organisation. Ein normaler Download bleibt auf Ihrem Gerät. Für Betreiber gibt es die [Anleitung zur Lieferung](/info/work-delivery.html) und [CLI-Batchverarbeitung und Automatisierung](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Format-IDs für Links und die CLI
In einem Link verwenden Sie `format=png`. In der [Befehlszeile](/info/cli.html) verwenden Sie `--export=png`. [Links, die beim Öffnen etwas auslösen](/info/url-export.html#every-format-value) listet jeden Wert auf. Die Befehlszeile nimmt auch `svgz`, `wmf`, `bmp`, `aac`, `ogg` und `flac` an, und die Paketformate `rpm` und `tar.gz` legen die Datei in ein Linux-Paket.
:::
