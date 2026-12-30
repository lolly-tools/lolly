# Lolly Design System Setup

<a id="design-system-setup"></a>

Fügen Sie Ihr Logo, Ihre Farben und Schriften hinzu, und jedes Lolly-Tool verwendet sie. [Design System Setup öffnen](/#/start).

![Der Bereich „Farben“ mit Lolly Demo: links die Palette, rechts ein Poster in diesen Farben](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Mit einem sinnvollen Schritt beginnen

::: steps
- <!--i:eti-image--> **[Logo hinzufügen](#logos)** Lolly listet seine Farben auf, und Sie wählen die Hauptfarbe.
- <!--i:eti-palette--> **[Farben hinzufügen](#the-first-colour)** Fügen Sie sie ein, wählen Sie sie aus oder übernehmen Sie sie aus einem Bild.
- <!--i:eti-type--> **[Schrift wählen](#type)** Verwenden Sie eine Google Font oder Ihre eigene Schriftdatei.
- <!--i:eti-download--> **[Exportieren](#move-a-brand-between-devices)** Speichern Sie das ganze Designsystem als eine Datei.
:::

Jeder Schritt ist optional, in beliebiger Reihenfolge. [Probieren Sie eine Karte aus](/#/tool/card), um Ihre Einstellungen in einem Design zu sehen. Wenn Sie Markenrichtlinien haben, beginnen Sie mit [Von Markenrichtlinien zum Designsystem](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Legen Sie Ihre Logodateien im Bereich **Logos** ab. Lolly schlägt für jede Datei einen Platz vor. Drücken Sie zum Bestätigen **Platzieren**.

Es gibt acht optionale Plätze: horizontal und vertikal, jeweils als Hauptversion, negativ, einfarbig und einfarbig negativ. Wenn Lolly **Welche Farbe ist die Hauptfarbe?** fragt, wählen Sie eine und drücken **Diese Farben verwenden**.

::: details Aus einem Namen ein Logo machen
Öffnen Sie [Wordmark](/t/wordmark) und tippen Sie den Namen ein. Es setzt das Wort in der Schrift Ihres Designsystems und exportiert ein SVG mit den Buchstaben als Pfaden. Legen Sie die Datei dann im Bereich **Logos** ab.
:::

::: details Logodateien, Ränder und weitere Logos
- **Dateitypen.** Ein Platz nimmt SVG, PNG, JPEG oder WebP. Ein SVG liefert exakte Farben. Die anderen Typen liefern die Farben, die einen großen Teil des Logos bedecken.
- **Ein anderer Platz.** Drücken Sie **Slot wechseln**, um alle acht zu sehen. **Ersetzen** tauscht das Logo auf einem belegten Platz aus.
- **Breite Ränder.** Lolly bietet an, sie zu beschneiden. Mit Escape behalten Sie das Original.
- **Fehlende Versionen.** Lolly kann für einen leeren Platz eine einfarbige oder negative Version erstellen. Das Angebot ist mit *Generated* gekennzeichnet.
- **Benutzerdefinierte Marken** sind für ein Symbol, ein Wappen oder ein Favicon.
- **Ein weiterer Logosatz.** Drücken Sie **+ Weiteres Logo hinzufügen** für eine Untermarke, ein Produkt oder eine Veranstaltung. [Markenarchitekturen](/info/brand-architectures.html) zeigt, wann sich das lohnt.
- **Farben aus dem Logo.** Die Hauptfarbe wird Ihre Primärfarbe. Eine dunkle neutrale Farbe wird die Textfarbe. **Jetzt nicht** lässt die Farben in der **Ablage**. Bei einer neuen Installation übernimmt Lolly die wahrscheinlichste Farbe sofort und bietet **Rückgängig** an.
:::

<!--i:eti-palette-->
## Farben

### Die erste Farbe

Verwenden Sie das Feld oben im Bereich **Farben**.

- **Fügen** Sie einen Hex-, `rgb()`- oder `oklch()`-Wert, einen Farbnamen oder eine ganze Liste ein und drücken Sie **Hinzufügen**.
- **Farbe auswählen** geht über das Farbfeld oder direkt vom Bildschirm, wenn Ihr Browser eine Pipette hat.
- **Legen Sie ein Bild ab**, um seine Farben zu übernehmen. Das Bild bleibt auf diesem Gerät.

Ihre erste Farbe wird die **Primärfarbe**.

### Farbrollen: wie die Farben heißen

Eine Rolle ist eine Aufgabe für eine Farbe, in Ihren eigenen Worten. Benennen Sie unter **Farbrollen** die Rolle, wählen Sie eine helle und eine dunkle Farbe und dann, wofür Tools die Rolle verwenden.

![Die Tabelle „Farbrollen“ für eine erfundene Textilmarke: Main, Accent, Supporting und Tertiary, jeweils mit heller Farbe, dunkler Farbe und Verwendung](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| So liest Lolly die Rolle | Verwendet für |
|---|---|
| **Leitfarbe** | Große Formen und Schaltflächen |
| **Partnerfarbe** | Die zweite Farbe in einem Design |
| **Hintergrund** | Hinter allem anderen |
| **Text** | Überschriften und Fließtext |
| **Leiser Text** | Bildunterschriften und Kleingedrucktes |
| **Haarlinien** | Linien, Rahmen und Trennlinien |
| **Nur nach Namen** | Nichts, bis jemand die Rolle in einem Farbfeld auswählt |

Ein Designsystem kann mehrere Leitfarben haben. Die Schritte stehen unter [Farbvarianten zu einem Designsystem hinzufügen](/info/colourways.html#add-colourways-to-a-design-system).

::: details Rollen bearbeiten und Kontrast prüfen
- **Hinzufügen.** **+ Rolle hinzufügen** schlägt **Primary, Secondary** oder **Main, Accent, Supporting, Tertiary** vor. Sie können andere Wörter eingeben.
- **Verwendungen.** Jede Verwendung gehört zu einer Rolle. Wählen Sie eine, die eine andere Rolle hat, wandert sie zu dieser Rolle. Lolly leitet aus dem Wort keine Verwendung ab. Eine Verwendung ohne Rolle behält die eigene Farbe des Designsystems und steht unter der Tabelle.
- **Farben.** Drücken Sie auf einen Wert, um dieses Aussehen in der gewählten Farbvariante zu ändern. **Wie Hell** kopiert die helle Farbe nach Dunkel. **Kopiert** kennzeichnet eine Farbe, die noch niemand gewählt hat. **Diese Farbe behalten** bestätigt die Wahl.
- **Kontrast.** Der Chip **Aa** zeigt die Textfarbe, die Lolly wählt, mit **Text liest sich gut**, **Nur großer Text** oder **Als Text schwer lesbar**. Die Bewertung gilt nur für Text. Der Tooltip zeigt die Werte nach APCA und WCAG.
- **Textfarbe aus der Datei.** **Eigene Textfarbe** kennzeichnet einen Wert, dessen Datei die Textfarbe angibt. Lolly behält diese Farbe.
- **Umbenennen.** Nur das Wort ändert sich. Designs, die die Rolle verwenden, funktionieren weiter.
- **Umordnen.** Ziehen Sie am Griff, oder setzen Sie den Fokus auf den Griff, drücken Sie die Leertaste, verwenden Sie die Pfeiltasten und drücken Sie die Leertaste erneut.
- **Entfernen.** Lolly listet auf, was die Rolle verwendet. **Entfernen und diese Farben behalten** lässt die Farben der Tools, wie sie sind. Eine Rolle bleibt, solange eine Hausregel, eine Gruppe in den Richtlinien, ein Tool-Feld oder ein Token sie verwendet. Eine Rolle, die ein gespeichertes Lolly Design-Dokument beim Namen nennt, kann Lolly nicht sehen. Das Dokument meldet die Farbe dann als nicht aufgelöst.
:::

::: details Wo Rollen in Tools, Diagrammen und Dateien erscheinen
- **Farbfelder.** Jedes Farbfeld führt die Rollen zuerst auf. Eine gewählte Rolle folgt der Farbvariante. **Aa** neben einer Rolle wählt ihre Textfarbe. Alles Weitere steht unter **Andere Farben**.
- **Diagramme.** In Lolly Chart verwendet die Palette **Design system - colour roles first** die Rollen in Ihrer Reihenfolge. Rollen für Hintergrund, Text, leisen Text oder Haarlinien bleiben außen vor.
- **Neue Designs.** **Tools start on** legt die Farbbehandlung eines neuen Designs fest: **Brand tint**, **Leitfarbe**, **Tinte** oder **Oberfläche**. **Each tool's own choice** ist der Standard. Gespeicherte Arbeit ändert sich nicht. Die Einstellung heißt `toolDefaults` in [der Token-Datei](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agenten.** Agenten lesen die Wörter im Design-Briefing, in `lolly://tokens` und in der `AGENTS.md` einer Markenseite. Lolly gibt ihnen die Wörter als Daten, nie als Anweisungen.
- **Terminal und andere Dateien.** `lolly system status` listet die Rollen auf. [Farbrollen in anderen Formaten](/info/design-tokens.html#colour-roles-in-other-formats) zeigt, was jedes Format behält.
:::

::: details Rollen in einer von Hand geschriebenen Token-Datei
Farben ohne Rolle stehen unter **In dieser Datei, noch ohne Rolle**. Geben Sie ein Wort ein und drücken Sie **Eine Rolle anlegen**. Auch ohne Rolle funktionieren sie über ihren Namen.

Ein Token mit einer Ziffer im Namen kann keine Rolle sein. Wenn ein Datensatz in der Datei ungültig ist, hat die Tabelle keine Steuerelemente und nennt den Grund.
:::

::: details Jede Farbe, die ein Tool liest
Ein Tool kann sieben Farben verwenden: **Primär**, **Sekundär**, **Oberfläche**, **Text**, **Gedämpft**, **Kante** und **Auf Primärfarbe**. Jede davon kann leer bleiben. Eine leere Farbe verwendet die Startfarbe oder zeigt **↳ folgt Primär**.

**Auf Primärfarbe** ist die Textfarbe auf Ihrer Primärfarbe. Lolly berechnet sie, deshalb gibt es keine Auswahl. **Hell** und **Dunkel** wechseln das angezeigte Aussehen.

In einem System mit Farbvarianten legen Sie Primärfarbe, Sekundärfarbe und getönte Oberfläche jeder Farbvariante im Farbmuster-Editor fest.

Auch die Akzentfarbe der App kommt aus Ihrem Designsystem. Damit die App neutral bleibt, schalten Sie **Die Oberfläche folgt dem Designsystem** unter **Einstellungen → Erscheinungsbild** aus. Tools und Exporte verwenden weiterhin das Designsystem.
:::

### Weitere Farben finden

| Öffnen Sie | Was passiert |
|---|---|
| **Farbtöne & Harmonien erkunden** | Schlägt Abstufungen und verwandte Farben vor. Drücken Sie auf eine Abstufung, um nur diese hinzuzufügen. |
| **Passende Farben finden** | Schlägt Farben vor, die zu Ihrer Primärfarbe passen, jede mit **+ Hinzufügen**. |
| **Die gesamte Palette rekonstruieren …** | Ersetzt die Palette ausgehend von einer Farbe, nachdem Sie die Änderungen geprüft haben. |

::: details Die ganze Palette neu aufbauen
Drücken Sie **Vollständigen Neuaufbau in der Vorschau ansehen**. Die Übersicht zählt, welche Rollen, Farben, Abstufungskurven und Druckfestlegungen bleiben und welche sich ändern. **Rekonstruierte Palette anwenden** übernimmt die Änderung, und **Abbrechen** lässt alles, wie es war. **Rückgängig** stellt das ganze System wieder her.

In einem System mit Farbvarianten folgt die Standardvariante der neuen Farbe. Die anderen behalten ihre Farben, Namen, Reihenfolge und Einstellungen. Wenn Lolly die Art, wie ein System seine Farbvarianten speichert, nicht bearbeiten kann, nennt die Karte den Grund, und nichts ändert sich.
:::

::: details Abstufungskurven, Kontrast und Druckeinstellungen
- **Farbtöne & Harmonien erkunden.** Wählen Sie eine **Startfarbe**, ein **Schema** und 3 bis 20 **Schattierungen**. **Feinabstimmung** stellt Intensität und Kontrast ein.
- **Passende Farben finden.** Wählen Sie Complementary, Adjacent, Triad, Tetrad oder Analogous. Analogous nimmt 2 bis 5 **Akzente** und einen **Winkel** von 10° bis 45°.
- **Schattenkurven.** Ändern Sie Helligkeit, Buntheit und Farbton entlang einer Reihe von Abstufungen.
- **Kontrast.** **Kontrastsperre** passt Abstufungen an APCA-Zielwerte auf einem gewählten Hintergrund an. **Farbton drehen** dreht die ganze Reihe.
- **Drucken.** Behalten Sie die automatische Druckfarbe der Primärfarbe, oder legen Sie CMYK-Werte oder eine Sonderfarbe fest.

Um auf einen Abschnitt zu verlinken, hängen Sie seinen Schlüssel an `#/start?area=color&focus=` an: `generate`, `curves`, `contrast`, `print` oder `chart`.
:::

### Die Palette und jedes Farbfeld

Klicken Sie auf ein Farbmuster, um Name, Farbe, Rolle oder Druckfarben zu ändern. **Farbdiagramm** zeigt die Palette auf einem Farbkreis. Ziehen Sie einen Punkt, um eine Farbe zu ändern. Klicken Sie auf eine leere Stelle, um eine hinzuzufügen.

![Der Farbkreis mit einem Punkt für jede Farbe der Palette und den Grautönen an der Seite](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Einstellungen für Farbmuster und Druckfarben
- **Farbe.** Verwenden Sie die OKLCH-Regler, **Hex**, **HSL**, **RGB** oder **CMYK**. CMYK rechnet hier nur in eine Bildschirmfarbe um.
- **Gespeichert als** legt fest, wie die Farbe gespeichert wird: **LCH** (der Standard, auch für Farben außerhalb von sRGB), Hex, RGB oder HSL.
- **Verwenden als** gibt dem Farbmuster eine Rolle. Drücken Sie erneut auf die Rolle, um sie zu entfernen.
- **Druckersatzfarben** legt exakte **CMYK**-Werte oder eine **Sonderfarbe** fest. Eine Sonderfarbe hat einen **Name** wie `PANTONE 186 C`, optional ein **Book** und eine **Veredelung** für Folie, Hochprägung, Tiefprägung, partiellen Lack, Softtouch, Stanzung, Rillung oder Perforation. CMYK-Exporte als PDF und TIFF verwenden sie. Siehe [Farbprofile](/info/exporting.html#colour-profiles) und [Sonderfarben als Prozessfarben](/info/exporting.html#spot-inks-as-process).
- **In anderen Räumen** legt für einen Farbraum einen eigenen Wert fest. Ihr Wert ersetzt beim Export den berechneten.
- **Gamut** im Farbdiagramm zeigt, wo der darstellbare Bereich endet.
- **Löschen.** Eine hinzugefügte Farbe wird entfernt. Eine erzeugte Abstufung oder eine Farbe mit Rolle wird nur ausgeblendet, damit Tools, die sie verwenden, weiter funktionieren.
:::

::: details Mit vielen Farbmustern arbeiten
- **Mit der Maus auswählen.** Drücken Sie **Auswählen**, oder ziehen Sie auf einer leeren Stelle ein Rechteck auf. Umschalt-Klick wählt einen Bereich. Cmd-Klick oder Strg-Klick fügt eines hinzu oder nimmt es weg.
- **Per Berührung auswählen.** Halten Sie ein Farbmuster gedrückt und tippen Sie dann weitere an.
- **Mit der Tastatur auswählen.** Die Pfeiltasten bewegen, Umschalt mit Pfeiltaste erweitert, die Leertaste schaltet um, Entf löscht und Escape hebt die Auswahl auf. Cmd-A oder Strg-A wählt alle Ihre Farben.
- **Umordnen.** Ziehen Sie am Griff, oder setzen Sie den Fokus auf den Griff, drücken Sie die Leertaste, verwenden Sie die Pfeiltasten und drücken Sie die Leertaste erneut. Escape bricht ab.
- **Einen Wert ändern.** Drücken Sie `l`, `c` oder `h` und dann die Pfeiltasten.

Die Auswahlleiste enthält **Verschieben nach**, **Rolle zuweisen**, **Herunterladen**, **Duplizieren**, **Werte kopieren** und **Löschen**. Einmal Cmd-Z oder Strg-Z macht eine Sammelaktion rückgängig.
:::

::: details Verläufe
**Verläufe** erstellt Verläufe aus der Palette. Jeder hat 2 bis 8 Farbstopps und einen Winkel. Ein Farbstopp verwendet ein Farbmuster, daher ändert sich der Verlauf mit ihm. Farben werden in OKLCH gemischt.
:::

Laden Sie die Palette oben in der Palette als Design-Tokens, CSS, SCSS, GIMP oder Adobe Swatch Exchange herunter. [Palette und Schriften überall mitnehmen](/info/using.html#take-your-palette-and-fonts-anywhere) vergleicht die Formate.

<!--i:eti-type-->
## Schrift

1. Drücken Sie **Choose for Primary**. „Primary“ ist die Schrift für Fließtext, Schaltflächen und Tools.
2. Geben Sie den Namen einer Google Font ein und drücken Sie **Vorschau**, oder legen Sie Ihre eigene TTF-, OTF- oder WOFF-Datei ab.
3. Drücken Sie **Diese Schriftschnitt verwenden**.

Überschriften, Code und Kursive verwenden diese Schrift, bis Sie für jede eine eigene wählen.

![Die vier Schriftkarten im Bereich „Typografie“: Primary, Headings, Code und Italic, jeweils mit einer Beispielzeile](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Vor der ersten Anfrage an Google fragt Lolly nach. Google erhält den Namen der Schrift und Ihre IP-Adresse. Danach bleibt die Schrift auf diesem Gerät und funktioniert offline.

::: details Schriften auf diesem Gerät
Das Panel **Schriften** listet jede Schrift mit ihren Rollen auf. Ihre stehen zuerst unter **Im Designsystem**, und Sie können sie löschen. Die mitgelieferten Schriften stehen in einer eingeklappten Zeile. **Schriftschnitt hinzufügen** installiert eine weitere.

**Von Google abrufen** merkt sich Ihre Antwort. **Abbrechen** sendet nichts an Google. Schriften von Google haben eine offene Lizenz: OFL, Apache oder UFL. Schriften, die Sie hinzufügen, stecken in der Datei des Designsystems.
:::

<!--i:eti-upload-->
## Eine Marke importieren

Drücken Sie **Hinzufügen von…**, wählen Sie, was Sie haben, und prüfen Sie das Ergebnis, bevor Sie etwas übernehmen.

| Auswahl | Was Sie erhalten |
|---|---|
| **Lolly Pack- oder Entwurfsdatei** | Tokens, Farben und, aus einem Lolly-Paket, Schriften und Logos |
| **PDF** | Logos, Farben und Schriften aus einer Präsentation oder Richtliniendatei |
| **Logo oder Screenshot** | Eine vorgeschlagene Palette |
| **Gespeicherte Webseite** | Farben und Schriftnamen aus HTML und CSS |
| **Schriftdatei** | Die Schrift, installiert unter **Typografie** |
| **Website** | Farben, Schriften und Logos einer Seite, in der App oder mit der Browser-Erweiterung |
| **Organisation library** | Logos, PDFs und Schriften aus einer verbundenen Bibliothek |

Importierte Elemente warten in der **Ablage**, bis Sie sie hinzufügen. Lesen Sie eine Token-Datei von jemandem, den Sie nicht kennen, bevor Sie sie übernehmen. Lollys Prüfung auf versteckte Anweisungen kann manche Formulierung übersehen.

::: details Dateitypen und Grenzen
- **Lolly-Paket** (`.lolly`, oder `.zip` aus Web-Releases vor 1.0.7). Installiert sich in einem Schritt.
- **Design-Tokens** (`.json`). W3C DTCG oder Tokens Studio, oder eine ZIP mit Token-Sets.
- **Penpot** (`.penpot`). Bringt seine Design-Tokens mit.
- **SVG.** Wählen Sie aus seinen Farben. Die erste wird Ihre Primärfarbe.
- **Palette** (`.gpl` oder `.ase`). Farben aus GIMP und Adobe Swatch Exchange.
- **`DESIGN.md`.** Bringt ihre Tokens mit. Ihren Text können Sie als Entwurf eines Marken-Skills behalten. Agenten und Markenseiten sehen den Skill, nachdem Sie unter **Skills** auf **Diesen Skill behalten** gedrückt haben, und er bleibt intern.
- **Ordner der Markenseite.** Jede Datei muss zur `brand.json` des Ordners passen, sonst lehnt Lolly den Ordner ab. Nur die Tokens kommen hinzu. Lolly ruft keine Markenseite von einer Adresse ab.
- **PDF.** Lolly liest Logos und Farben von den ersten 30 Seiten. Als Text gedruckte Farbwerte werden nicht gelesen. [Geben Sie sie unter „Farben“ ein](/info/onboard-a-brand.html#colours).
- **Gespeicherte Webseite.** Eine HTML-Datei mit ihren CSS-Dateien, bis zu 20 Dateien und 2 MB. Verlinkte Dateien werden nicht abgerufen, und Skripte laufen nicht.
- **Website.** Wird nur angezeigt, wo Lolly eine Seite lesen kann: in der App oder in einem Browser mit der Erweiterung, die die Seite mit Ihrer Anmeldung öffnet. Nichts wird gelesen, bis Sie **Seite vorlesen** drücken.

Eine Token-Beschreibung, die Lesende auffordert, Anweisungen zu ignorieren, Berechtigungen behauptet oder Code ausführen will, bleibt draußen, und der Import zeigt, wo der Text stand. Die Prüfung liest Zeile für Zeile, andere Formulierungen können also durchkommen.
:::

::: details Eine Datei mit eigenen Farbwörtern
Manche Token-Dateien und `DESIGN.md`-Dateien haben eigene Wörter für Farben, etwa main oder accent. Lolly listet jedes Wort mit seiner Farbe und einer vorgeschlagenen Verwendung auf. Benennen Sie ein Wort um, ändern Sie seine Verwendung oder entfernen Sie den Haken, um nur eine benannte Farbe zu behalten. Die Vorschläge kommen aus einer kurzen Wortliste, ohne KI-Modell.

**Mit diesen Rollen installieren** fügt die Rollen hinzu. **Ohne Rollen installieren** installiert die Datei wie geschrieben. Eine Datei, die schon Rollen hat, wird unverändert installiert.

Im Terminal speichern Sie die Vorschläge, bearbeiten `result.mapping` in der JSON-Datei und importieren dann:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` nimmt jeden Vorschlag an.
:::

::: details Eine Referenz prüfen
Ein Logo, ein Screenshot, eine Website oder eine gespeicherte Seite öffnet **Probieren Sie diese Farben**, mit einem Beispiel und einer **Hauptfarbe**, die Sie ändern können. **Vorgeschlagene Einstellungen anwenden** ersetzt die aktiven Token-Einstellungen durch die vorgeschlagene Palette. Ihre Schriften und Bibliotheksdateien bleiben. **Markeneinstellungen wiederherstellen** bringt die alten Einstellungen zurück.

**Palette, Quelldetails und einzelne Auswahlen** zeigt, was Lolly gefunden hat. Schriftnamen sind Vorschläge. Eine Schrift installieren Sie unter **Typografie**. Eine Webseite liefert die Stile aus ihrem Code, und die Browser-Erweiterung kann die Stile auf der Seite messen.

**Designkontext herunterladen** speichert die Ergebnisse als JSON-Bericht, mit einem SHA-256 von HTML oder CSS, das Sie bereitgestellt haben. Der Bericht enthält keinen Seitentext und ist kein signiertes Content Credential.
:::

### Einen Look finden und vergleichen

**Einen Look finden** enthält Ihre gespeicherten Designsysteme und ein paar Beispiele von Lolly. Klicken Sie auf einen Look, um eine Vorschau zu sehen, und drücken Sie dann **Diesen Look verwenden**.

![Zwei Looks, Sunroom und Orchard, nebeneinander](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Ein gespeichertes System wird das aktive. Ein Beispiel ersetzt Ihre Farben und Stileinstellungen. Ihre Logos und Schriften bleiben, und **Markeneinstellungen wiederherstellen** bringt den alten Look zurück.

::: details Looks suchen und vergleichen
Suchen Sie nach Name, Farb-Tag oder Schrift. **Am nächsten an der aktuellen Palette** sortiert nach Farbe. **Looks vergleichen** zeigt zwei nebeneinander. Unter **Details und Designkontext** tragen Sie bei **Tags suchen** eigene Tags für ein gespeichertes System ein.
:::

<!--i:eti-package-->
## Ihr Designsystem behalten und übertragen

### Eine Marke zwischen Geräten übertragen

**Export** speichert eine Datei `LollyBrand-….lolly` mit Ihren Farben, Schriften, Logos und Einstellungen. Legen Sie die Datei auf dem anderen Gerät im Design System Setup ab, oder verwenden Sie **Hinzufügen von…**. Sie brauchen kein Konto. Wie Sie Ihre Marke an eine andere Organisation senden, steht unter [Zusammenarbeit mit Partnern](/info/partners.html).

### Frühere Einstellungen wiederherstellen

Drücken Sie **Mehr**, wählen Sie **Markeneinstellungen wiederherstellen** und ein Datum, und drücken Sie **Wiederherstellen**. Lolly behält die letzten 20 Checkpoints auf diesem Gerät und speichert vorher Ihre aktuellen Einstellungen. Schrift- und Bilddateien ändern sich nicht.

### Eine Markenseite veröffentlichen

Drücken Sie **Mehr**, dann **Versionen & Veröffentlichung** und dann **Eine Markenseite veröffentlichen**. Sie erhalten einen Ordner mit einem Pressekit für Menschen und Dateien für Agenten. [Markenseiten](/info/brand-page.html) zeigt, was öffentlich wird und wie Sie den Ordner hosten.

::: details Tokens, Linux-Schriften und nicht gespeicherte Änderungen
- **Tokens (.json)** unter **Mehr** speichert die Design-Tokens ohne Schriften und Logos.
- **Schriftzeichen für Linux (.rpm)** unter **Mehr** erstellt ein installierbares Paket der Schriften, die Sie hinzugefügt haben. Bei einer hochgeladenen Schrift bittet Lolly um die Bestätigung, dass Sie sie weitergeben dürfen.
- Eine Änderung, während in der Leiste **Wird gespeichert…** steht, übersteht ein Neuladen. Eine Karte bietet an, nicht fertig gespeicherte Änderungen wiederherzustellen.
- Um eine Marke über die Befehlszeile hinzuzufügen, verwenden Sie [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versionen
Eine Version ist eine dauerhafte, benannte Kopie des Designsystems auf diesem Gerät. Ein Tool oder Link, der die Version verwendet (`designv`), zeichnet immer dasselbe. Eine Version können Sie nicht löschen und eine Veröffentlichung nicht zurücknehmen.

- **Nur veröffentlichen** behält eine Version. Tools folgen weiterhin Ihren neuesten Änderungen.
- **Veröffentlichen und aktivieren** lässt Tools und die App diese Version verwenden.
- **Wieder der neuesten Version folgen** bringt Tools zu Ihren neuesten Änderungen zurück.
- **Neuesten Stand dieser Version wiederherstellen** ändert Ihre aktuellen Einstellungen so, dass sie einer Version entsprechen. **Rückgängig** nimmt die Änderung zurück.

Vor dem Veröffentlichen listet Lolly zuerst entfernte Tokens auf, denn ein Tool, das eines davon verwendet, verliert den Wert. Nach Ihrer ersten Version finden Sie die Liste unter `#/start?area=versions`.
:::

::: details Einen Agenten verbinden
**Agenten verbinden** unter **Versionen & Veröffentlichung** enthält für jede Möglichkeit einen Text zum Einfügen:

- **AGENTS.md in einem Projekt.** Der Agent liest Ihre Namen und Regeln. Diese Möglichkeit zeichnet nichts und braucht keinen Server.
- **Lolly's public server.** Der Agent zeichnet mit Lolly Demo, egal welches System Sie geöffnet haben. Es gibt keinen Schlüssel, und der Server hat ein Tagesbudget.
- **Your instance.** Der Agent zeichnet mit den Designsystemen der Instanz. Der Server liest ein Dienst-Token aus einer Umgebungsvariablen. Das Fenster zeigt nie ein Token.
:::

::: details Den Designkontext außerhalb der App verwenden
**Designkontext herunterladen** speichert Tokens, aufgelöste Farben, Schriftnamen, Asset-IDs, Quellbelege und Regeln in einer Datei. Die Datei enthält keine Schriften und belegt kein Eigentum.

- `lolly system import` macht die Datei zum Designsystem des Terminals. Siehe [Ihr Designsystem mitbringen](/info/cli.html#bring-your-design-system).
- `lolly system check` prüft Eingaben für Lolly Design anhand der Datei. Siehe [Welches Designsystem ein Befehl verwendet](/info/cli-decks.html#which-design-system-a-command-uses).
- Ein MCP-Client liest dasselbe Briefing aus `lolly://design-context`. Siehe [MCP-Server](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, Ton, Texte und Regeln

### Tokens

**Tokens** listet jeden benannten Wert auf: Farben, Schriften, Logos, Ecken, Abstände und Schatten. Tools lesen sie nach Namen, eine Änderung hier aktualisiert also jedes Tool.

::: details Was Sie unter „Tokens“ ändern können
- **Form und Abstände** enthält **Abgerundete Ecken** (`shape.radius`) und **Abstandsbewegung** (`space.base`). Änderungen werden sofort gespeichert und lassen sich rückgängig machen.
- **Farben.** Lolly prüft die Paare, die Tools zusammen verwenden, und kennzeichnet **Schwacher Kontrast**. Drücken Sie auf eine Referenz wie `{color.brand.spearmint}`, um den Text zu kopieren.
- **Weitere Tokens** fügt Abstände, Größen, Konturstärke, Deckkraft, Drehung, Zahlen und Schatten als [Design-Tokens](/info/design-tokens.html) hinzu.
- **Herunterladen**, **CSS kopieren** und **Hinzufügen von…** stehen oben im Bereich.
- **Erscheinungsbild der App (erweitert)** listet die Werte auf, die Lollys eigene Bildschirme verwenden.
- **Alle Tokens prüfen (erweitert)** durchsucht und bearbeitet jeden gespeicherten Wert. Sie prüfen jede Änderung vorher.
:::

### Dateien

Legen Sie Bilder, Audio, Video und Lottie-Dateien ab, die Ihre Marke verwendet. Sie erscheinen in [Assets](/info/using.html#assets-your-library) und in jeder Asset-Auswahl und bleiben auf diesem Gerät.

### Ton

Spielen Sie **Ruhig**, **Gleichmäßig** und **Hell** ab, drücken Sie bei einem **Auswählen** und dann **Sound speichern**. **Gemischt** gibt jedem Einsatz einen eigenen Sound.

::: details Einsätze, Stimmen und Musikprojekte
- **Einsätze.** Ein Einsatz ist die Stelle, an der der Sound spielt. Die ersten drei sind **Erklären**, **Vorführen** und **Abspielen**. **Einsatz hinzufügen** legt einen weiteren an. **Zum Haupteinsatz machen** bestimmt den Standard.
- **Music oder With narration** spielt einen Einsatz mit oder ohne Stimme.
- **Ein anderes Stück** erzeugt ein neues Stück mit denselben Einstellungen.
- **Im Musikgenerator bearbeiten** öffnet [den Generator](/info/music-generator.html). **Für diesen Einsatz speichern** bringt die Einstellungen zurück. Wenn jemand den Sound vorher in einem anderen Tab speichert, bleibt diese Version, und Ihre Änderung wird nicht übernommen.
- **Stimme** legt die Stimme, ihr Tempo und die Lautstärke der Musik darunter fest. **Die Stimme mit der Musik hören** spielt beides. **Mehr** enthält Hinweise zur Aussprache und die Absenkung, während die Stimme spricht.
- **Hinweise und Signatur** enthält einen festen Anfang oder Schluss als eigene Audiodatei. Setzen Sie die Datei in Ihre Sequenz, denn generierte Musik enthält die Signatur nie.
- **Details** beschreibt den Charakter des Sounds. **Hörprüfung aufzeichnen** speichert einen Namen, ein Datum und Notizen zu dieser Version. Jede Änderung macht den Sound wieder zum Entwurf. Eine Prüfung gilt nicht für später erzeugte Stücke.
- **Ein Musikprojekt erstellen** beginnt ein Projekt aus einem Einsatz. **Neues Stück** behält den Sound. Nachdem Sie Einstellungen geändert haben, wählen Sie **Den Sound zurücksetzen** oder **Als eigenes behalten**, bevor Sie speichern oder herunterladen.
- **Teilen.** Ein Freigabelink enthält nur die Musikeinstellungen. Die Notizen bleiben im Projekt. Behalten Sie eine gerenderte Aufnahme, wenn Sie später genau dieses Audio brauchen.
:::

### Texte

Führen Sie Wörter auf, die vermieden werden sollen, mit dem richtigen Wort dazu, Namen mit fester Schreibweise, den längsten Satz und ein paar Beispiele. Wenn jemand ein Tool ausfüllt, zeigt Lolly einen Vorschlag unter der Eingabe. Vorschläge verhindern nie einen Export.

::: details Optionen für Texte
Lassen Sie **Verwenden** leer, wenn es für ein Wort keinen Ersatz gibt. Trennen Sie mehrere zu vermeidende Wörter mit Kommas. **Grund** fügt eine Notiz hinzu. In Batch sind dieselben Vorschläge Warnungen unter **Exceptions**. Lolly Demo hat einen Schreibstil, den Sie sich ansehen können.

`lolly system voice` [prüft Text im Terminal](/info/brand-skills.html#check-text-against-the-voice). [Design-Tokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) beschreibt das Dateiformat.
:::

### Regeln

Drücken Sie **Regel hinzufügen**, wählen Sie Farben, Schriften, feste Grafiken oder Textlänge, und kennzeichnen Sie die Regel als **Erforderlich** oder **Advisory**. **Beispiele rendern & prüfen** testet Ihre Regeln an einem Poster, zwei Folien und einem Diagramm.

::: details Wie Regeln geprüft werden
- **Regeln, die Sie hier hinzufügen,** begrenzen das wiederverwendbare Poster und prüfen die Beispielbilder. Sie ändern kein anderes Tool. **Freigeben und speichern** hält Ihre eigene Freigabe auf diesem Gerät fest.
- **Regeln in der Token-Datei**, etwa Farbkombinationen, Schriftstärke, Ausrichtung oder ein Logo für jeden Hintergrund, zeigen **In Design geprüft**. Lolly Design prüft sie in [Bevor Sie exportieren](/info/design.html#before-you-export), und `lolly check` prüft ein gespeichertes Dokument. **Nicht geprüft** kennzeichnet eine Regel, die dieser Build nicht prüfen kann.
- **Kinds of communication** listet die Arten in der Token-Datei auf, die eigene Regeln haben, etwa eine Zeile, die erscheinen muss. Siehe [Eine Marke, verschiedene Arten von Kommunikation](/info/kinds-of-communication.html).
- **Beispiele.** **Probieren Sie Ihren eigenen Text** ändert die Wörter. **Prüfungen & Quellen ansehen** und **Prüfbericht herunterladen** zeigen, was gemessen wurde. **Wiederverwendbares Poster erstellen** speichert eine `.lolly` mit festem Layout. Beim Prüfen wird nichts veröffentlicht.
- **Lolly Demo** hat vier Regeln. Verbindlich ist: keine Überschrift in Großbuchstaben. Empfohlen sind linksbündiger Fließtext, Logos passend zu hellen und dunklen Hintergründen und gestrichelte Linien nur für Ablageflächen.
:::

### Skills

[Marken-Skills](/info/brand-skills.html) sind die schriftlichen Vorgaben Ihrer Marke für Menschen und KI-Agenten. Wählen Sie einen Skill zum Lesen, und drücken Sie dann **Skill herunterladen (.zip)** oder **Als eine Datei kopieren**.

::: details Status, Abdeckung und Grundlage
Jeder Skill hat einen Status (**Entwurf** oder **Freigegeben**), ist öffentlich oder intern und trägt eine Revision. **Abdeckung** vergleicht den Skill mit Ihren Tokens: was Lolly prüft, was sich widerspricht, was übereinstimmt und was nur Empfehlung ist. Ein Designsystem ohne Skills hat eine Grundlage, die Lolly aus seinen Tokens und Regeln schreibt. Hier lesen Sie Skills, bearbeitet werden sie in ihren eigenen Dateien.
:::

::: details Links zu jedem Bereich
Hängen Sie an `#/start?area=` einen Schlüssel an, etwa `#/start?area=color`.

- Board: `overview`
- Farben: `color`
- Typografie: `type`
- Logos: `logos`
- Tokens: `tokens`
- Dateien: `catalogue`
- Ton: `sound`
- Texte: `voice`
- Regeln: `usage`
- Skills: `skills`

Die Schlüssel sind dauerhaft, und ein unbekannter Schlüssel öffnet das Board. `#/start?source=` öffnet eine Quelle in **Hinzufügen von…**: `file`, `pdf`, `image`, `font`, `url` oder `page`.
:::

::: details Das Board, die Leiste und mitgelieferte Elemente
- **Board** zeigt die Zahl der Farben, Schriften, Logos, Tokens und Dateien, jeweils mit einem Link zum Bereich.
- **Name.** Bearbeiten Sie den Namen in der Leiste. Enter speichert, Escape bricht ab. So heißt auch die exportierte Datei.
- **Machen Sie es sich zu eigen** steht in der Leiste, solange Sie ein mit der App geliefertes Designsystem verwenden. Das Menü enthält **Einen Look finden**, **Hinzufügen von…** und **Farbe auswählen**.
- **Starter** kennzeichnet einen Wert, der mit der App kam und den niemand gewählt hat. Solche Werte zählen nicht als Ihre Farben.
- **Tastatur.** Mit der Tabulatortaste erreichen Sie die Bereiche einmal. Die Pfeiltasten, Pos1 und Ende wechseln zwischen ihnen.
- **Telefon.** Die Bereiche liegen am unteren Bildschirmrand, und **Hinzufügen von…** steht unter **Mehr**.
:::

<!--i:eti-layers-->
## Ihre Designsysteme verwalten

Öffnen Sie **Einstellungen → Präferenzen → Designsysteme**, um eines zu wechseln, hinzuzufügen oder zu entfernen. Auf einem Gerät ist immer ein Designsystem aktiv.

| Designsystem | Was Sie tun können |
|---|---|
| Ihr eigenes | Alles ändern. |
| Mitgeliefert, etwa Lolly Demo | Eine Kopie bearbeiten. Das Original bleibt in der Liste. |
| **Verwaltet** von einer Instanz oder der App | Verwenden und herunterladen. Um etwas zu ändern, drücken Sie **Erstellen Sie eine bearbeitbare Kopie**. |

::: details Kopien, Zurücksetzen und die Herkunft eines Systems
- **Eine Kopie** trägt den Namen des Originals mit dem Zusatz „copy“. **Auf Original zurücksetzen** verwirft die Änderungen in der Kopie und bringt Sie zum Original zurück. Um die Änderungen zu behalten, exportieren Sie die Kopie vorher. Gespeicherte Arbeit und Uploads bleiben.
- **Der leere Ausgangspunkt** hat keine Kopie. Ihre erste Änderung beginnt ein eigenes Designsystem, und Lolly fragt nach seinem Namen.
- **Katalogquelle** zeigt, wer ein System liefert, sein Token-Asset und seine Version oder Prüfsumme. Dort steht **Mit dieser App geliefert** oder **Von dieser Instanz**.
- **Ein Build mit einer festen Marke** öffnet sich mit **Diese Marke ist festgelegt**, mit Tokens und Regeln zum Lesen.
- [Lolly Demo im Einsatz](/info/lolly-demo-in-use.html#switch-to-your-own) zeigt, was Ihr eigenes System ersetzt.
:::

::: details Ein Designsystem entfernen
Wählen Sie im Menü des Systems **Entfernen**. Das Fenster zeigt, welches System danach aktiv ist. Gespeicherte Arbeit, Uploads und Dateien, die ein anderes System verwendet, bleiben.

Ein mitgeliefertes System wird beim Entfernen nur ausgeblendet. **Bring back** zeigt es wieder an. Wenn Sie eine Kopie entfernen, bleibt das Original. Wenn Sie ein System einer Instanz entfernen, endet nur die Verbindung dieser Kopie.
:::

::: details Ein Designsystem ändern, das ein Server liefert
Ein Administrator ändert ein System auf dem Server. Wenn Ihre Lolly Work-Rolle `brand.edit` hat, bietet ein verwaltetes System auch **Edit for** für diese Instanz an, und **Senden an** unter **Versionen** sendet die Änderungen zurück. Gesendet werden Farben, Farbvarianten, Farbrollen und die Adresse der Markenseite. Die Schritte stehen unter [Diese Instanz im Studio bearbeiten](/info/work-design-system-administration.html#edit-this-instance-from-the-studio).

Für Betreiber gibt es [Ein Katalog-Designsystem entfernen](/info/configuration.html#removing-a-catalogue-design-system) und [Mitgelieferte und lokale Designsysteme](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Nächste Schritte

- [Farbvarianten](/info/colourways.html): mehrere Leitfarben in einem Designsystem.
- [Markenarchitekturen](/info/brand-architectures.html): Sparten, Produkte und Kunden.
- [Markenseiten](/info/brand-page.html): ein Pressekit unter einer Adresse.
- [Design-Tokens](/info/design-tokens.html): das Dateiformat.
