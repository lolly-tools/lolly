# Den Standort aus einem Foto entfernen

Ein Foto kann den Aufnahmeort, die Uhrzeit und das Smartphone enthalten. Sehen Sie nach, was darin steckt, und speichern Sie dann eine bereinigte Kopie. Lolly liest das Foto auf Ihrem Gerät und lädt nichts hoch.

<!--i:eti-checklist-->
## Ein Foto bereinigen

::: steps
- <!--i:eti-upload--> **[Verify öffnen](/#/verify)** Legen Sie Ihr Foto auf der Seite ab.
- <!--i:eti-eye--> **Nachsehen, was darin steckt** **Eingebettete Metadaten** listet Standort, Gerät und Urheber auf.
- <!--i:eti-download--> **Bereinigte Kopie drücken** Die neue Datei enthält diese Angaben nicht.
:::

::: note Fotos vom iPhone
Für ein HEIC-Foto gibt es noch keine bereinigte Kopie. [Wandeln Sie es stattdessen in JPEG um](/info/convert/heic-to-jpg/). Der Standort wird dabei nicht übernommen, es sei denn, Sie setzen den Haken bei **Keep location**.
:::

<!--i:eti-file-->
## Andere Dateien

Verify bereinigt JPEG-, PNG-, SVG- und PDF-Dateien sowie Audiodateien wie MP3 und WAV. Für ein Word-Dokument öffnen Sie [Für das Teilen vorbereiten](/#/prepare) und wählen aus, welche Eigenschaften entfernt werden.

Auf der [Befehlszeile](/info/cli-files.html) genügt dafür ein Befehl:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Senden Sie ein Dokument mit Namen im Text? [Schwärzen Sie die Wörter](/t/redact).
