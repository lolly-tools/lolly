# Lolly Batch und Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** erstellt viele Versionen eines Designs, etwa ein Poster für jede Stadt. **Lolly Multi-edit** nimmt eine Änderung, etwa ein neues Datum, an mehreren gespeicherten Designs vor.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Viele Versionen eines Designs erstellen

::: steps
- <!--i:eti-image--> **Design wählen.** Drücken Sie im Export-Panel eines Tools **Make many versions**, oder öffnen Sie [Lolly Batch](/#/batch) und wählen Sie eine Vorlage.
- <!--i:eti-table--> **Zeilen füllen.** Tippen Sie, fügen Sie Zellen aus einer Tabelle ein oder drücken Sie **CSV importieren**.
- <!--i:eti-eye--> **Zeile ansehen.** Drücken Sie das Auge neben ihrer Vorlage.
- <!--i:eti-download--> **Rendern drücken.** Alle Zeilen werden in einer `.zip` heruntergeladen.
:::

![Eine Batch-Tabelle mit vier Zertifikaten, ein Name in jeder Zeile](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Für eine Kampagne über Kanäle, Größen und Sprachen hinweg verwenden Sie [Content Matrix und Campaign Factory](/info/content-factory.html).

::: details Zeilen aus Excel, Google Sheets oder Airtable füllen
- **Einfügen** Sie einen Block von Zellen, oder importieren Sie eine `.csv`- oder `.xlsx`-Datei. Der Import fügt Zeilen hinzu oder ersetzt den Batch.
- **Eine Tabelle verbinden** Sie über **Weitere Aktionen** und dann **Connect sheet**, für Google Sheets, Airtable oder eine Arbeitsmappe.
- **Spalten** unter dem Raster zeigt weitere Eingaben. Die Schaltfläche **Fill** einer Spalte füllt die ganze Spalte, und **Design-Token** verknüpft dort eine Farbe oder Größe mit einem Token ([Viele Dokumente auf einmal verknüpfen](/info/token-workflows.html#link-many-documents-at-once)).
- Wenn Sie in eine Zelle mit Export-Einstellungen einfügen, fragt Lolly, welche Eingabe jede Spalte füllt.
:::

::: details Dateinamen, Formate und Größen festlegen
**Export-Einstellungen** neben **Rendern** enthält den Namen der ZIP-Datei, das Standardformat, die Einheiten und die DPI. Dort können Sie die Zeilen auch als CSV exportieren oder an einen Druckbogen senden.

Öffnen Sie **Spalten**, um jeder Zeile eigene Werte für Breite, Höhe, Einheit und DPI zu geben. Eine Zeile mit eigenem Format, eigener Größe oder eigenem Dateinamen verwendet die Standardwerte nicht.
:::

::: details Zeilen und Zellen auswählen
- **Zeilen.** Setzen Sie bei einer Zeile den Haken, oder klicken Sie bei gedrückter Umschalttaste auf ein zweites Kästchen, um einen Bereich zu wählen. Das oberste Kästchen wählt die Seite aus, und **Select all *N* rows** nimmt die anderen Seiten dazu. Verwenden Sie dann **Apply to selected**, **Edit input**, **Duplizieren**, **Entfernen**, **Export selected CSV** oder **Print selected rows**. **Undo remove** holt die letzten Zeilen zurück.
- **Zellen.** Ziehen Sie, klicken Sie bei gedrückter Umschalttaste oder verwenden Sie Umschalt+Pfeiltasten. **Zellen kopieren** (Strg+C oder Cmd+C) kopiert sie für eine Tabelle. Ein einzelner eingefügter Wert füllt jede ausgewählte Zelle.
- **Tasten.** Enter bearbeitet eine Zelle. Umschalt+Leertaste wählt ihre Zeile aus. Strg+A oder Cmd+A wählt alle Zellen auf allen Seiten aus, oder von einem Kästchen aus alle Zeilen. Escape hebt die Auswahl auf.
:::

::: details Einen Batch speichern oder einen Ordner als Zeilen öffnen
**Sitzungen** speichert alle Zeilen des Rasters als einen Batch in „Projekte“. **Folders…** im selben Menü öffnet einen Projektordner mit einer Zeile für jedes gespeicherte Design.
:::

::: details Dieselben Einstellungen noch einmal verwenden
Nach einem Download bietet **Make another** im Export-Panel zwei Möglichkeiten. **Same settings with a different file** behält die Ausgabeeinstellungen. **A different use for this piece** öffnet das Design in Batch, um Größe oder Format zu ändern.

Um eine Konfiguration in Batch zu speichern, wählen Sie Zeilen aus und öffnen **Weitere Aktionen → Saved setups**, oder drücken Sie **Alt+Umschalt+R**. Eine Konfiguration enthält Vorlagenversion, Format, Größe, Einheit, DPI und die angehakten Einstellungen, ohne den Inhalt. **Pin** hält bis zu zehn Konfigurationen neben den zehn neuesten bereit.

**Apply to selected** zeigt Dateinamen, Größen und Muster, bevor Sie rendern. Wenn eine Zeile fehlschlägt, rendert **Erneut versuchen** das Original noch einmal. Um eine Korrektur zu verwenden, bearbeiten Sie die Zeile und wählen **Review corrected row**.
:::

::: details Batch oder „Ordner rendern“
Um gespeicherte Designs ohne Raster erneut zu rendern, wählen Sie sie in „Projekte“ aus und klicken auf **Auswahl rendern**, oder wählen Sie **Ordner rendern** ([Etwas Gespeichertes finden](/info/find-your-work.html#find-something-you-saved)).
:::

### Mit einer Aufnahme beginnen

Machen Sie aus einem Vortrag oder Interview Zitatkarten und Audiogramme.

1. Wählen Sie **Weitere Aktionen** und dann **Start from a recording**, und öffnen Sie eine Audio- oder Videodatei.
2. Hören Sie sich jede Passage mit **Abspielen** an und haken Sie an, was bleiben soll.
3. Wählen Sie **Quotes**, **Audiograms** oder beides und dann **Hinzufügen**. Jede Passage wird eine Zeile.

Prüfen Sie Namen und Zahlen, denn die Spracherkennung kann sie falsch verstehen.

::: details Dateigröße, Sprachmodell und Content Credentials
Lolly findet die Passagen auf Ihrem Gerät. Beim ersten Mal wird das Sprachmodell heruntergeladen. Dateien bis 250 MB funktionieren. Die Pfeile an einer Passage verschieben Anfang und Ende um jeweils ein Wort.

Eine Quote-Zeile lässt den Namen der sprechenden Person leer, damit Sie ihn eintragen. Eine Audiogram-Zeile hat Untertitel und wird als MP4 gerendert, und ihr Tonclip wird in Ihren Assets gespeichert.

Solange bei **Content Credentials** ein Haken gesetzt ist, [erfasst jeder Clip und jedes Audiogramm, aus welcher Aufnahme es stammt](/info/exporting.html#content-credentials-c2pa). Im Terminal verwenden Sie [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Farbvarianten und Themes pro Zeile

Geben Sie jeder Zeile in der Spalte `_themes` der CSV eine eigene Farbvariante oder Hell und Dunkel. Zum Beispiel `{"":"dark","colourway":"beach"}`. Im Raster gibt es dafür noch kein Steuerelement. Eine Zeile aus einem gespeicherten Design behält die Auswahl, mit der es gespeichert wurde.

::: details Leere Zellen, Fehler und das Terminal
Eine leere Zelle oder `{}` verwendet die Standardwerte des Designsystems. Eine Zelle, die Lolly nicht lesen kann, wird als Problem aufgelistet, und ihre Zeile verwendet die Standardwerte.

Im Terminal liest `lolly batch rows.csv --document=card.json` dieselbe Spalte.

- Eine Spalte `theme` enthält einen Namen wie `beach` oder `dark`. Ein Name, den das Designsystem nicht kennt, stoppt den Batch, bevor eine Datei geschrieben wird.
- `--theme=<name>` oder `--_themes=<json>` gilt für jede Zeile. Die eigene Zelle einer Zeile hat Vorrang.
- `--export=<format>` oder `--format=<format>` legt das Format aller Zeilen fest. Die eigene `format`-Zelle einer Zeile hat Vorrang.
- `--themes` funktioniert nicht mit einem Batch, weil es für jede Variante eine Datei schreibt.
:::

### Eine Sprache pro Zeile

Ein Tool mit eigenen Formulierungen, etwa Certificate, kann eine Spalte `language` mit einem Code wie `de`, `ja` oder `ar` haben. Formulierungen und Datum stehen dann in dieser Sprache. Arabisch und Urdu laufen von rechts nach links. Eine leere Zelle verwendet die Sprache der App, und eine Sprache ohne Übersetzung wird auf Englisch ausgegeben.

### Zeilen übersetzen

1. Haken Sie die Zeilen an und drücken Sie **Translate**.
2. Wählen Sie die Sprachen. Jede Zeile bekommt eine Kopie für jede Sprache.
3. Öffnen Sie **Exceptions**. Korrigieren Sie einen Entwurf in der Tabelle, oder drücken Sie **Accept**.

Chrome und Edge schreiben die Entwürfe am Computer auf Ihrem Gerät, und Ihr Text wird nirgendwohin gesendet. In anderen Browsern behalten die Kopien den Originaltext, damit ein Mensch ihn übersetzt.

::: details Was übersetzt wird und die Arbeit mit einem Übersetzungsbüro
Beim ersten Mal lädt der Browser die jeweilige Sprache herunter.

Links, `{{placeholders}}`, Namen in den Namensfeldern einer Zeile und die Namen im Bereich **Writing** Ihres Designsystems bleiben, wie sie sind. Tabellen innerhalb einer Zeile und Design-Ebenen ohne benanntes Feld behalten den Originaltext.

**Exceptions** listet Entwürfe auf, die niemand angenommen hat, geänderte Zahlen und Text, der abgeschnitten oder sehr klein ist. Text, der etwas anderes verdeckt, wird nicht gefunden. Sehen Sie sich deshalb auch die Vorschau an.

Für ein Übersetzungsbüro drücken Sie noch einmal **Translate** und wählen **Export**. Dort wird die Übersetzungsspalte der CSV ausgefüllt, und **Importieren** setzt den Text in die passenden Zeilen.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Mehrere gespeicherte Designs gemeinsam bearbeiten

1. Wählen Sie in **Projekte** zwei bis acht gespeicherte Designs aus und klicken Sie auf **Gemeinsam bearbeiten**. In Batch wählen Sie Zeilen aus und dann **Edit side by side**.
2. Ändern Sie eine Eingabe unter **Gemeinsam**. Jedes Design mit dieser Eingabe ändert sich.
3. Klicken Sie auf eine Karte, um nur dieses Design zu ändern.
4. Drücken Sie **Alle speichern**, oder **Alle herunterladen** für eine einzige `.zip`.

Jede Karte behält ihre eigene Farbvariante und ihr eigenes helles oder dunkles Aussehen.

::: details Gemeinsame Eingaben, einzelne Designs und Tastaturschritte
- **Gemeinsam** enthält die Eingaben, die zwei oder mehr Designs miteinander teilen. Zwei Designs aus demselben Tool teilen alle Eingaben.
- Jedes Design hat eine eigene eingeklappte Karte mit seinen übrigen Eingaben, seinem Format, seiner Größe und **Herunterladen**.
- Klicken Sie in einem Design auf Text, einen Preis oder ein Logo, um zu seiner Eingabe zu springen. **Alt+Klick** führt zur selben Eingabe unter **Gemeinsam**.
- **Alt+Pfeil nach oben** und **Alt+Pfeil nach unten** wechseln zum selben Feld im vorherigen oder nächsten Design.
- **Eingaben filtern…** grenzt alle Karten auf einmal ein. **Eingabeaktionen** unter **Gemeinsam** verknüpft ein Design-Token in jedem Design.
- **Seite** blättert durch Designs mit mehreren Seiten. **Play / Pause** und die Zeitleiste spielen alle Videos zusammen ab.
:::

::: details Grenzen
- Lolly Multi-edit öffnet bis zu acht Designs. Für mehr wählen Sie in „Projekte“ **Als Tabelle bearbeiten**, um sie als Zeilen in Batch zu öffnen.
- Ein `#/multi`-Link funktioniert nur auf Ihrem eigenen Gerät. Sie können ihn nicht teilen.
- Ordner lassen sich in Multi-edit nicht öffnen. Die Suchleiste schließt Multi-edit nicht ein.
:::

<!--i:eti-map-pin-->
## Nächste Schritte

- [Eine Datei exportieren](/info/exporting.html)
- [Vorlagen](/info/templates.html)
- [Ihre Arbeit finden und wiederherstellen](/info/find-your-work.html)
