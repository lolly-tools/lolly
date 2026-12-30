# Ein Design importieren

Öffnen Sie eine Datei aus Figma, Penpot, Illustrator, InDesign, Photoshop oder Affinity in Lolly Design und bearbeiten Sie Text, Formen und Bilder. Die Datei wird auf Ihrem Gerät gelesen, und nichts wird hochgeladen.

::: steps
- <!--i:eti-lolly--> **Import öffnen** Öffnen Sie in [Lolly Design](/#/tool/design) das **Lolly-Menü** und wählen Sie **Ein Design importieren**.
- <!--i:eti-layers--> **Art wählen** Unter **Importieren als** ersetzen Sie das Board, fügen Artboards hinzu oder machen ein Video.
- <!--i:eti-upload--> **Datei auswählen** Jede Ebene wird eine Box, die Sie bearbeiten können.
- <!--i:eti-eye--> **Vergleichen** Prüfen Sie Schriften und Farben am Original.
:::

![Lolly Design mit einem Poster auf der Arbeitsfläche und dem Lolly-Menü oben in der Werkzeugleiste](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Wählen, wie die Datei hereinkommt

| Importieren als | Was Sie erhalten |
|---|---|
| **Das Board ersetzen** | Eine Seite in der Größe der Datei. Bei einem langen PDF oder einer Präsentation wählen Sie die Seite. |
| **Als Zeichenflächen** | Jede Seite oder Folie als Artboard |
| **Als zeitgesteuerte Szenen** | Jede Seite als Szene auf der Zeitleiste |

<!--i:eti-image-upload-->
## Was aus jeder App übernommen wird

| App | Datei | Was übernommen wird |
|---|---|---|
| **Figma** | `.fig`, über *File → Save local copy* | Bearbeitbare Ebenen, ohne Figma-Konto oder Plugin |
| **Penpot** | `.penpot` oder `.zip` | Boards, Ebenen, Seiten und Gruppen. Eine `.penpot`-Datei behält auch ihre [Layouts](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai`, als *PDF-kompatibel* gespeichert, oder `.pdf` | Vektorgrafik, Text und Bilder |
| **InDesign** | `.idml`, oder `.indd` und `.indt` als [Vorschau](#indesign-files) | Jeder Druckbogen mit seinen Rändern |
| **Photoshop** | `.psd` oder `.psb` | Text, Formen und Pfade. [Andere Ebenen](#photoshop-files) werden zu Bildern. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` oder `.aftemplate` | [Artboards, Formen, Text und Bilder](#affinity-files) |
| **PowerPoint** | `.pptx` | Eine Folie oder alle. [Eine Präsentation umstellen](/info/rebrand.html) ändert auch das Aussehen. |
| **AutoCAD und CAD-Apps** | `.dxf` | [Linien, Kurven und Text](#dxf-drawings-and-floor-plans), in Gruppen |
| **Jede andere Design-App** | `.svg` | Formen, Text und Bilder. In Figma entfernen Sie vor dem Export den Haken bei *Outline text*. |

::: details Dateien aus Premiere, Final Cut und Bannerbear
- **Premiere** und Final Cut Pro 7: eine `.xml`-Datei oder eine Lolly-ZIP mit XML und Medien. [Austausch mit Premiere XML](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO und Final Cut Pro X**: eine `.edl`-, `.otio`- oder `.fcpxml`-Datei (1.8 bis 1.11). [Austausch mit EDL, OpenTimelineIO und FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: eine V5-Bildvorlage als `.json`. [Bannerbear-Vorlagen](#bannerbear-templates)

Für die Zeitleistendateien wählen Sie **Das Board ersetzen**. Die Clips öffnen sich auf der Zeitleiste, und der Importbericht listet auf, was nicht übernommen wurde. [Formate](/info/formats.html#bringing-files-in) nennt jede andere Datei, die Lolly öffnet.
:::

Keine Datei zur Hand? Öffnen Sie eines dieser Designs.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Was mit den Ebenen passiert

- **Text** bleibt Text, mit Größe, Schriftstärke, Ausrichtung und Farben.
- **Rechtecke, Kreise und Pillenformen** bleiben Formen, mit Füllung, Deckkraft und Drehung.
- **Bilder** kommen auf Ihrem Gerät in **Meine Bilder**.
- **Aufwendige Grafik** mit Verläufen oder Mischmodi wird zu einem Bild, das sein Aussehen behält.

Vergleichen Sie das Ergebnis vor dem Teilen mit dem Original. Abgeschnittener Text, fehlende Schriften und CMYK-Farben können anders aussehen.

<!--i:eti-palette-->
## Schriften und Farben in Ihrem Designsystem

Eine Schrift, die Sie nicht haben, wird durch eine aus Ihrem Designsystem ersetzt. Ein Hinweis listet jede Änderung auf und hat die Schaltfläche **Markenschriften hinzufügen**. Um die Schrift Ihres Unternehmens zu behalten, fügen Sie sie vor dem Import im Bereich **Typografie** von [Lolly Design System Setup](/info/brand-studio.html) hinzu. Importierte Farben bleiben, wie sie sind, bis Sie andere aus Ihrer Palette wählen.

<!--i:eti-info-->
## Hinweise zu jeder App

::: details Penpot-Layouts: erhalten oder fest
Eine `.penpot`-Datei behält ihre Flex- und Grid-Layouts, verschachtelte Gruppen, benannte Seiten, Deckkraft und Mischmodi. [Layout in Lolly Design](/info/design-layout.html) erklärt die Steuerelemente. Eine Gruppe mit Maske, Schatten oder Unschärfe wird zu einem Bild, wenn sich das Aussehen so erhalten lässt, und eine nicht unterstützte Kombination zeigt einen Fehler.

Der ältere ZIP-Export von Penpot enthält jede Seite als SVG, daher hat jede Ebene eine feste Position. Die Meldung nach dem Import nennt die Zahl der Layouts, die fest geworden sind. Ein einzelnes Board, das als SVG exportiert wurde, wird genauso importiert, ohne Meldung.
:::

::: details InDesign-Dateien
**Der Import von `.indd` und `.indt` ist eine Vorschau.** Abstände, Stile und Effekte können von InDesign abweichen, und der Importbericht listet die Warnungen auf. Wenn es auf das Ergebnis ankommt, exportieren Sie aus InDesign eine `.idml`-Datei (*Datei → Exportieren → InDesign Markup*) und importieren Sie diese.

Lolly konvertiert die Datei auf Ihrem Gerät, ohne InDesign. Dateien ab InDesign 2.0 lassen sich öffnen, bis zu 100 MB in der App und 128 MB im Terminal. Sie können die Konvertierung abbrechen.

- **Bleibt erhalten:** Absatz- und Zeichenformate, Objekte der Musterseiten, Tabellen, Listen, Füllungen, Konturen, abgerundete Ecken, Deckkraft und Mischmodi.
- **Wird angenähert:** Blocksatz wird linksbündig. Ein Rahmen mit mehreren Größen oder Schriften verwendet die häufigsten. Ein Verlauf verwendet seine erste Farbe. Text, der durch mehrere Rahmen läuft, steht ganz im ersten. Verbundene Zellen verlieren ihre inneren Rahmenlinien, und andere Eckenformen als abgerundete werden abgerundet gezeichnet.
- **Entfällt:** Abstand vor und nach Absätzen, Einzüge, Großbuchstaben, Kapitälchen, Hoch- und Tiefstellung, horizontale Skalierung, Neigung, Textumfluss, Schatten, andere Effekte, vertikale Ausrichtung im Rahmen, Tabellenformate und im Text verankerte Objekte. Der Bericht zählt jedes davon.
- **Fehlendes Foto:** Wählen Sie seinen Namen im Navigator aus, klicken Sie im Inspektor auf **Bild festlegen** und laden Sie das Original hoch.

Im Terminal konvertiert `lolly adobe indd document.indd --output=document.idml` eine Datei, und `lolly adobe idml document.indd` listet jeden Druckbogen auf. Der Konverter wurde anhand von Beispieldateien geschrieben. [Quelle und Einschränkungen](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop-Dateien
Lolly öffnet RGB-, Graustufen-, CMYK- und Lab-Dokumente mit 8, 16 und 32 Bit und zeigt sie mit 8 Bit an. Text, Effekte und Smartobjekte, die Lolly nicht lesen kann, werden zu Bildern oder Annäherungen. Die Übereinstimmung mit Photoshop ist nicht geprüft, vergleichen Sie deshalb das Ergebnis.

Im Terminal können Sie eine Datei untersuchen, eine unveränderte Kopie behalten oder ein Lolly Design-Dokument erstellen:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Der letzte Befehl schreibt jede Bildebene als PNG in `media`, damit `lolly package design.json --asset-dir=media` eine `.lolly`-Datei erstellen kann. [Lolly Darkroom](/info/darkroom.html) öffnet Ebenen aus Photoshop und GIMP auch für die Farbkorrektur.
:::

::: details Affinity-Dateien
Dateien aus Affinity 1, 2 und 3 öffnen sich auf Ihrem Gerät, ohne Affinity.

- **Bleibt erhalten:** Artboards (oder Seiten), Gruppen und ihre Namen, Deckkraft, gängige Mischmodi, Rechtecke, Kurven mit bearbeitbaren Punkten, einfarbige Füllungen und Verläufe, Konturen, Schlagschatten, Textstile, Tabellen und Bilder.
- **Entfällt oder wird angenähert:** Relief, Unschärfe, Schein und andere Effekte, Anpassungen, Live-Filter, Masken, Musterseiten, Konturen innen oder außen an einer Kurve und das Farbprofil von CMYK-Bildern. Der Importbericht führt jedes davon mit Anzahl auf.
- **Text** wird neu gesetzt, daher können sich Zeilenumbrüche verschieben. Eine fehlende Schrift wird durch die ähnlichste ersetzt.

Affinity veröffentlicht sein Dateiformat nicht. Der Leser wurde mit KI-Unterstützung nach einer öffentlichen Beschreibung geschrieben und nicht in Affinity geprüft. Wenn die Ebenen nicht lesbar sind, öffnet sich die Datei als ein Bild mit einem Hinweis. Wenn es auf das Ergebnis ankommt, exportieren Sie aus Affinity ein SVG oder PDF.

Eine Datei darf bis zu 96 MB groß sein und 32 Millionen dekodierte Pixel enthalten. Asset-Bibliotheken, Pinsel und Stile lassen sich nicht öffnen. Im Terminal gibt `lolly affinity file.afdesign` die Details aus, `--preview=preview.png` schreibt die Vorschau und `--output=design.json` schreibt die Ebenen. [Quelle und Herkunft](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF-Zeichnungen und Grundrisse
ASCII- und Binärdateien aus AutoCAD R12 bis 2018 lassen sich öffnen. Jede DXF-Ebene wird eine Gruppe und jedes Textstück eine Textbox. Die Zeichnung wird auf etwa 2.400 Pixel an der langen Seite skaliert. Der Importbericht nennt den echten Maßstab als „ein Pixel sind N mm“. Eine Datei ohne Einheiten wird in Millimetern gelesen.

- **Entfällt und wird im Bericht gezählt:** externe Referenzen (XREFs), Papierbereich-Layouts, Ansichtsfenster, ausgeschaltete oder gefrorene Ebenen, Schraffuren, Volumenkörper, Führungslinien und Bilder. Öffnen Sie eine externe Referenz als eigene Datei.
- **Schriften:** Lolly kann SHX-Schriften nicht zeichnen, dieser Text verwendet deshalb die Standardschrift.
- **Grenzen:** 32 MB, 2 Millionen Gruppencodes, 250.000 Elemente, 10.000 Blöcke und 2.000 Ebenen in Lolly Design. Blöcke werden bis zu acht Stufen tief aufgelöst.

Im Terminal gibt `lolly dxf plan.dxf` den Bericht aus. `--output=plan.svg` schreibt eine Vorschau, `--output=plan.json` schreibt die Boxen, und `--layers=WALLS,DOORS` behält nur diese Ebenen.
:::

::: details Bannerbear-Vorlagen
Laden Sie das JSON der V5-Vorlage herunter, oder lassen Sie [`lw render-api inventory`](/info/work-move-from-render-api.html) von jeder eine Kopie aufbewahren. Öffnen Sie die Datei hier, oder führen Sie `lolly import template.json` aus.

- **Bleibt erhalten:** Text, Rechtecke, Kreise und Bildrahmen, mit Position, Größe, Drehung und Deckkraft. Ebenennamen werden zu IDs, damit alte Anfragen dieselben Namen verwenden können.
- **Wird angenähert:** Eine SVG-Form wird eine einfache Box, bereit für die Grafik.
- **Wird aufgelistet und weggelassen:** Bilder und Schriften werden aufgelistet und nicht heruntergeladen. QR-Codes, Barcodes, Bewertungen, Lottie, Audiowellen, animierte Hintergründe, Gruppen, ausgeblendete Ebenen und Ebenen ohne feste Box entfallen.

Dieser Import wurde nach der öffentlichen Dokumentation von Bannerbear gebaut und lief noch nicht mit einem echten Konto. Vergleichen Sie das Ergebnis mit der Vorschau der Vorlage. Bannerbear V2 und Placid liefern nur Feldnamen und eine Vorschau. Bauen Sie diese Vorlagen nach Augenmaß nach.
:::

<!--i:eti-film-->
## Ein Video daraus machen

Wählen Sie **Als zeitgesteuerte Szenen**, oder ziehen Sie die Datei auf die Galerie und wählen Sie **Ein Video aus seinen Einzelbildern erstellen**. Jeder Frame, jedes Board und jede Seite wird der Reihe nach ein Clip. Kürzen Sie die Clips, fügen Sie Musik oder eine Sprachaufnahme hinzu und exportieren Sie MP4, WebM, GIF oder APNG. [Der Sequenz-Editor](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## So geht es weiter

- [Ein Design mit Regeln teilen](/info/create-a-tool.html): andere dürfen Wörter und Bilder ändern.
- [Choreografieren](/info/animating.html#choreograph-one-click-a-whole-motion-arc): die Ebenen einer importierten Seite animieren.
- [Viele Versionen erstellen](/info/batch.html#make-many-versions-of-one-design): eine fertige Datei für jede Zeile einer Tabelle.
- [Eine Datei exportieren](/info/exporting.html#word-opendocument-and-indesign): Druck, Web und InDesign IDML.
- [Design-Tokens](/info/design-tokens.html): Ihre Farben aus Penpot oder Tokens Studio übernehmen.

<!--i:eti-shield-check-->
## Grenzen und Sicherheit

- Eine Datei darf bis zu 100 MB groß sein, ein Lolly Design-Dokument bis zu 20.000 Ebenen und 256 Seiten haben.
- SVG-Grafiken enden bei 2.000 Elementen. Lolly zeigt eine Warnung und lässt den Rest weg.
- Lolly entfernt Skripte, Event-Handler und fremde Objekte aus jedem SVG. Es läuft also kein Code aus der Datei.
