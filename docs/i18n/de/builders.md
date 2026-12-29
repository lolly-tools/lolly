# Lolly für Entwickler

Die technische Dokumentation - für alle, die Tools erstellen, Lolly in eine Pipeline integrieren, es selbst hosten oder die Plattform erweitern.

**Ihr Vorteil.** Erstellen Sie ein Tool einmal, und die Anfrage kommt nicht mehr zu Ihnen zurück. Das ständig wiederkehrende „Können Sie mir schnell mal…" das Ihre Nachmittage auffrisst, wird zu einer Vorlage, die andere selbst ausfüllen - korrekt, ohne dass Sie eingebunden werden müssen. Ihre Arbeit besteht aus reinem HTML/CSS/JS: versioniert, diffbar, überprüfbar und auf einer offenen Engine laufend, ohne Vendor-Lock-in - sie bleibt also Ihre eigene. Automatisieren Sie den Produktionslauf, und Ihre Zeit fließt in das interessante Problem, nicht in den zehntausendsten Export.

Lolly ist eine plattformunabhängige **Engine**, die denselben Render-Pfad über mehrere **Shells** hinweg ausführt (Web-PWA, Tauri Desktop/Mobile, CLI, TUI). Tools sind **Daten, kein gebündelter Code** - ein Manifest plus eine Vorlage plus optionale Hooks - sodass neue Tools ohne App-Update ausgeliefert werden. Beginnen Sie mit der [Übersicht](/info/overview.html) für die Architektur und folgen Sie anschließend dem Pfad, der zu Ihrem Vorhaben passt.

Neu auf der Plattform? Der **[Schnelleinstieg](/info/quickstart.html)** richtet eine Marke und Ihren ersten Render ein, bevor Sie tiefer einsteigen.

## Die Architektur verstehen



- **[Übersicht](/info/overview.html)** - warum es Lolly gibt, die Trennung von Engine/Shell/Tools, die Capability Bridge und die festgelegten architektonischen Grundsatzentscheidungen.
- **[Design Tokens](/info/design-tokens.html)** - das DTCG-Token-Modell, in dem Marken ausgedrückt werden, und wie Tools diese nutzen.

## Tools erstellen

Jedes Steuerelement unten wurde aus einer deklarierten Eingabe in `tool.json` erzeugt. Sie schreiben die Manifest-Zeile, der Host zeichnet das Widget, und dasselbe Modell steuert die CLI und die URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Tools erstellen](/info/authoring-tools.html)** - der vollständige Leitfaden: Manifest, Vorlage, Styles, Hooks, Komposition und Veröffentlichung.
- **[Assets erstellen](/info/authoring-assets.html)** - Katalog-Assets, Stufen, Sprachversionen, Paletten, themenfähige Icons und Schriftarten.
- **[Host API](/info/host-api.html)** - die `HostV1`-Capability-Bridge, gegen die jedes Tool geschrieben wird (die einzige API, die Tools zu sehen bekommen).
- **[URL-Modus](/info/url-mode.html)** - jede Eingabe als URL-Parameter; reservierte Parameter, kompakte Kodierung, gepackte Links.

## Ausführen & integrieren

- **[CLI](/info/cli.html)** - Headless-Rendering; derselbe Render-Pfad wie die GUI, gesteuert über `--foo=bar`-Argumente.
- **[TUI](/info/tui.html)** - die interaktive Terminal-Shell.
- **[MCP-Server](/info/mcp.html)** - der native Endpunkt, über den ein KI-Agent Tools entdecken und ausführen kann.
- **[KI-Agenten](/info/ai-agents.html)** - Lolly von einem Modell aus steuern: Eine URL ist die API.
- **[Chrome-Erweiterung](/info/extension.html)** - eine Live-URL als wiederverwendbares Asset erfassen.

## Ausliefern & betreiben

- **[Build-Leitfaden](/info/build-guide.html)** - jedes Zielsystem bauen: CLI, TUI, Desktop, Mobile.
- **[Deployment](/info/deployment.html)** - die Web-App, die Apps und die Backend-Dienste; wo welcher Teil läuft.
- **[Konfiguration](/info/configuration.html)** - Profile, Brand-Packs, Capability-Gating, Feature-Flags und Katalogvalidierung.

## Vertrauen & Daten

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Content Credentials Identity](/info/content-credentials-identity.html)** - CA-ausgestellte Signierung für On-Device-C2PA; Engine-Verträge und das Operator-Runbook.
- **[Datenübertragung](/info/data-transfer.html)** - das `lolly-backup`-Bundle: Envelope, Integrität und Cross-Shell-Garantien.
- **[Über das Projekt](/info/about.html)** - das Projekt, seine Lizenzgrenzen und das Repository.
