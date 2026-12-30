# Start

Öffnen Sie ein fertiges Design, ändern Sie den Text und exportieren Sie Ihr eigenes. Sie brauchen kein Konto.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Weitere Beispiele](/info/examples.html) · [Ihre erste Datei erstellen, Schritt für Schritt](/info/make-something.html) · [Was ist Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Ihre Marke einbringen

lolly.tools öffnet sich mit [Lolly Demo](/info/lolly-demo.html), einem Beispiel-Designsystem. Richten Sie Ihr eigenes ein, und jedes Tool verwendet Ihre Farben, Schriften und Ihr Logo.

![Der Raum Colours von Lolly Design System Setup bei einem neuen Designsystem: ein Live-Farbfeld, ein Eingabefeld und damit die gesamte erste Entscheidung](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Öffnen Sie [Lolly Design System Setup](/#/start) und beginnen Sie mit dem, was Sie haben:

- <!--i:palette--> **Eine Farbe.** Wählen Sie Ihre Hauptfarbe. Lolly erstellt daraus eine Palette mit einem hellen und einem dunklen Look.
- <!--i:upload--> **Eine Token-Datei.** **Hinzufügen von…** nimmt eine Token-Datei aus Penpot oder Tokens Studio, ein SVG oder ein `LollyBrand`-Paket an.
- <!--i:pentool--> **Ein fertiges Design.** Wählen Sie in Lolly Design **Ein Design importieren** und öffnen Sie eine [Datei aus Figma, Penpot, Illustrator, InDesign oder PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Markenrichtlinien.** [Von Markenrichtlinien zum Designsystem](/info/onboard-a-brand.html) behandelt eine ganze Identität.

Sie können nach einer Farbe aufhören. [Lolly Design System Setup](/info/brand-studio.html) erklärt jeden Bereich.

::: details Ein Designsystem ansehen, wechseln und teilen
- **Das aktive ansehen** Sie unter **Einstellungen → Design-System**.
- **Wechseln** Sie unter **Einstellungen → Präferenzen → Designsysteme**. Eine Organisation kann mehrere haben. [Markenarchitekturen](/info/brand-architectures.html) vergleicht die Möglichkeiten.
- **Teilen** Sie ein Designsystem als `LollyBrand`-Datei. Wer die Datei importiert, erhält dieselben Farben, Schriften und Regeln.
- **Ein verwaltetes Designsystem** kommt von Ihrer Organisation und hat ein Schloss. Erstellen Sie eine Kopie, um es zu bearbeiten.

![Der Tab „Design-System“ in den Einstellungen: das aktive Designsystem als Deckblatt und Seiten](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Für Entwickler: ein Markenpaket über die Befehlszeile erstellen
`ingest:brand` liest eine `tokens.json`, einen Ordner mit Token-Sets und `$metadata.json` oder ein `project.penpot`-Archiv.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registriert die Marke als Profil und erstellt ihren Katalog. Führen Sie Befehle mit `LOLLY_PROFILE=acme` aus, um das neue Paket zu verwenden. Siehe [Konfiguration](/info/configuration.html) und [Design-Tokens](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Vorhandenes übernehmen

- <!--i:pentool--> **Designs** öffnen sich in Lolly Design, Text und Ebenen bleiben bearbeitbar. [Ein Design importieren](/info/design-import.html) listet jedes Format auf.
- <!--i:document--> **Präsentationen.** Legen Sie eine PowerPoint-Datei ab und verwenden Sie ihre Folien, oder [übertragen Sie die ganze Präsentation auf Ihr Designsystem](/info/rebrand.html).
- <!--i:layers--> **Daten.** Fügen Sie eine Tabelle ein oder legen Sie eine CSV-Datei ab, um ein Diagramm, eine Agenda oder einen Satz Tickets zu füllen.

Ihre Dateien werden auf Ihrem Gerät gelesen. Eine Website kann auch [eine Datei über einen Link in Lolly öffnen](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Viele Dateien erstellen, teilen und automatisieren

Ein Poster und vier Zeilen in einer Tabelle:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Eine Datei pro Zeile** erstellen Sie in [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Teilen Sie einen Link**, der dasselbe Design auf einem anderen Bildschirm öffnet, oder [legen Sie fest, welche Teile andere ändern dürfen](/info/create-a-tool.html).
- <!--i:download--> **Exportieren** Sie für Druck, Bildschirm oder Video. [Eine Datei exportieren](/info/exporting.html) behandelt Größen und Formate.
- <!--i:cpu--> **Automatisieren** Sie mit [einem KI-Assistenten](/info/collaborating-with-agents.html), [der Befehlszeile](/info/cli.html) oder [MCP](/info/mcp.html).
