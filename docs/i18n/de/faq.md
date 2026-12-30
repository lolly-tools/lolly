# Fragen & Antworten

Häufig gestellte Fragen, dargestellt als Akkordeon auf `/info/start/faq.html`.

**So pflegen Sie die Inhalte:** Jede `##`-Überschrift unten ist eine Frage. Alles darunter,
bis zur nächsten `##`-Überschrift, ist die Antwort. Antworten verwenden das einfache Markdown der Website:
Trennen Sie Absätze mit einer Leerzeile. Fügen Sie hier Fragen hinzu, entfernen Sie sie oder ordnen Sie sie neu und
führen Sie `pnpm run build:info` (oder `pnpm run dev:web`) erneut aus.
Der Build ignoriert alles vor der ersten `##`-Überschrift (diesen Titel und diese Hinweise).

Die Reihenfolge richtet sich an Neulinge: zuerst der Haken, dann Ihre Dateien, dann das Herunterladen
und Ausführen von Lolly, dann Organisationen und schließlich die Entstehung. Der Anker jeder Frage
wird aus der englischen Frage an derselben Position gebildet, daher behält eine Übersetzung die
englische Reihenfolge bei.

## Warum ist es kostenlos? Wo ist der Haken?

**Wir haben Lolly für uns selbst gebaut.** SUSE brauchte Tausende von Dateien im eigenen Markendesign, ohne dafür etwas an externe Dienste weiterzugeben. Also haben wir ein Tool gebaut, das all das auf dem Gerät erledigt, und es als Open Source veröffentlicht, wie alles andere, das wir entwickeln. Wir pflegen es weiter, weil wir es jeden Tag nutzen. **Es gibt keine Verpflichtung:** Alles hier funktioniert mit oder ohne uns.

Jede veröffentlichte Version behält ihre Open-Source-Lizenz. Niemand kann Ihnen also ein Exemplar wieder wegnehmen, das Sie bereits nutzen.

## Wie viel hält SUSE unter Verschluss? (Oder: Wann wird uns der Boden unter den Füßen weggezogen?)

Die Engine, die Apps, die Schemas und die allgemeinen Tools sind Open Source. Privat bleiben SUSEs Marken, die Tools im SUSE-Markendesign und die Arbeit, die Lolly mit SUSEs eigenen IT-Systemen verbindet.

Als ein anderes Unternehmen 2023 den Quellcode seines Enterprise Linux schloss, gründete SUSE [OpenELA](https://openela.org) mit, um diesen Code offen zu halten.

## Warum der Name „Lolly Tools“?

In Australien, Neuseeland und Großbritannien ist ein „lolly“ eine Süßigkeit. Ein Tool wartet, bis Sie es zur Hand nehmen, und Lolly läuft zwischen den Einsätzen nicht und beobachtet Sie nicht.

## Warum ist alles grün?

lolly.tools öffnet sich mit [Lolly Demo](/info/lolly-demo.html), einem Beispiel-Designsystem, dessen Leitfarbe Grün ist. Wählen Sie eine andere [Farbvariante](/info/colourways.html) oder wechseln Sie unter [Einstellungen → Designsysteme](/#/settings?focus=design-systems-section) zu Ihrem eigenen Designsystem.

## Kann ich meine eigene Marke verwenden?

Ja. **Lolly Design System Setup** (`#/start`) erstellt ein Designsystem aus einer Farbe, einer Datei mit Design-Tokens oder einem fertigen Design. Jedes Tool verwendet dann dieses Designsystem. [Ihre Marke einbringen](/info/quickstart.html#put-your-brand-in) zeigt die Schritte.

Ein Designsystem Ihrer Organisation hat ein Schloss und ist schreibgeschützt. Erstellen Sie eine bearbeitbare Kopie, um es zu ändern.

## Wo ist das, was ich gestern erstellt habe?

- **Sie haben „Speichern“ oder „Speichern unter“ gedrückt:** Öffnen Sie **Projekte** auf dem Startbildschirm, im selben Browser oder in derselben App.
- **Sie haben nur „Herunterladen“ gedrückt:** Sehen Sie in Ihrem Download-Ordner nach und dann in **Assets**.

[Ihre Arbeit finden und wiederherstellen](/info/find-your-work.html) behandelt jeden Fall.

## Ich habe den Tab geschlossen. Ist meine Arbeit weg?

Gespeicherte Arbeit liegt unter **Projekte**. Einige Tools [speichern während der Arbeit](/info/find-your-work.html#which-tools-save-as-you-work), und auch ihre ungespeicherte Arbeit liegt unter **Projekte**. In den anderen Tools geht ungespeicherte Arbeit verloren, wenn Sie den Tab schließen. Drücken Sie also vorher **Speichern unter**.

## Wie ändere ich die Sprache?

Öffnen Sie das Menü in der oberen Ecke des Startbildschirms und wählen Sie **Sprache**. Lolly hat 27. Diese Anleitungen haben neben dem Suchfeld eine eigene Sprachschaltfläche.

## Wie entferne ich den Hintergrund eines Fotos?

Fügen Sie das Foto zu **Assets** hinzu, öffnen Sie es und wählen Sie **Hintergrund entfernen…**. Lolly speichert eine freigestellte Kopie, und das Foto bleibt auf Ihrem Gerät. Für einen einfarbigen Hintergrund wählen Sie **Farbschlüssel**. Diese Methode braucht keinen Download.

## Kann ich meine Arbeit als Datei statt als Link teilen?

Ja. Wählen Sie im Teilen-Fenster eine **.lolly**-Datei, wenn das Design Ihre eigenen Fotos oder viel Text enthält. Eine Datei enthält das Design, seine Bilder und auf Wunsch das Tool.

Ihr Name kommt nur hinein, wenn Ihr Profil das erlaubt. Lizenzierte Grafiken bleiben draußen, sofern Sie sie nicht selbst einschließen. [Ihre Arbeit teilen](/info/using.html#sharing-your-work) erklärt jede Wahl.

## Wozu dienen meine Profilangaben?

Sie füllen Tools aus, die danach fragen, etwa den Namen auf einem Namensschild. Sie bleiben auf Ihrem Gerät und kommen nicht in Ihre Dateien, solange Sie diese Option nicht einschalten. [Datenschutz](/info/privacy.html) listet auf, was Sync und Lolly Work senden.

## Wie bekomme ich die Apps für Mobilgeräte oder den Desktop?

[Lolly auf Ihrem Gerät](/info/install.html) hat eine Anleitung und einen Download für jedes Smartphone, jedes Tablet und jeden Computer.

Ihre Organisation kann auch eine eigene Kopie der App bauen: siehe die [Build-Anleitung](/info/build-guide.html).

## Lolly meldet, dass WebGPU erforderlich ist. Was kann ich tun?

Lolly zeichnet mit WebGPU, einer Grafikfunktion aktueller Browser. Versuchen Sie der Reihe nach:

1. Aktualisieren Sie Ihren Browser.
2. Schalten Sie in den Einstellungen des Browsers die Grafik- oder Hardwarebeschleunigung ein und starten Sie den Browser neu.
3. Verwenden Sie einen [getesteten Browser](/info/supported-environments.html).
4. [Installieren Sie die App](/info/install.html) auf einem Mac, iPhone oder iPad.

## Kann Lolly meine Dateien aus Figma, Penpot, Illustrator oder InDesign bearbeiten und rendern?

Ja. Wählen Sie in **Lolly Design** **Ein Design importieren** und dann die Datei: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** oder **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, ein Affinity-Dokument oder **jedes SVG**. Sie brauchen kein Konto, kein Plugin und keine Lizenz für eine Design-App.

Text bleibt bearbeitbar, und Bilder kommen in Ihre Bibliothek. [Ein Design importieren](/info/design-import.html) listet auf, was aus jeder App übernommen wird.

## Können zwei Personen ohne Internet am selben Design arbeiten?

Ja, im selben Netzwerk, auch über einen Smartphone-Hotspot. Eine Person teilt eine Einladung als Link, QR-Code oder Kurzcode, und die andere nimmt sie an. Für Personen in verschiedenen Netzwerken verwenden Sie Lolly Work. Siehe [Zusammenarbeiten](/info/collaborate.html).

## Wie schalte ich eine Funktion ein oder aus?

Öffnen Sie [Einstellungen → Weitere Optionen](/#/settings?focus=feature-flags-section) und verwenden Sie die Schalter. Ihre Organisation kann einige davon für Sie festlegen, und diese sind gekennzeichnet.

## Was unterscheidet Utilities von Tools?

Ein Tool erstellt etwas Neues. Ein Utility erledigt eine Aufgabe an einer Datei, die Sie bereits haben, etwa ein PDF komprimieren, ein Foto umwandeln oder versteckte Daten entfernen. Ihre Datei bleibt auf Ihrem Gerät, sodass ein Vertrag oder ein Familienfoto nicht auf einer Website landet, die Sie nicht kennen. [Die Utilities ansehen](/info/utilities.html).

![Der Tab „Utilities“ mit Karten für Lolly Compare, Lolly Convert, „Für das Teilen vorbereiten“ und Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Kann unsere Organisation SSO, gemeinsame Projekte und Freigaben nutzen?

Ja, mit **Lolly Work**, einem Open-Source-Server, den Ihre Organisation betreibt. Er ergänzt Single Sign-on, gemeinsame Projekte und Assets, Freigaben und Audit-Einträge.

Wenn Ihre Organisation Lolly Work bereits hat, lesen Sie [Lolly in Ihrer Organisation nutzen](/info/organisation.html). Um einen Server einzurichten, beginnen Sie mit [Lolly Work bereitstellen](/info/work-deployment.html).

## Welche Hürden sind bei der Einführung von Lolly zu erwarten?

Die Arbeitsweise eines Teams zu ändern, dauert länger als die Installation. Jemand muss das Designsystem und die ersten Vorlagen einrichten. Beginnen Sie mit etwas, das Ihr Team oft erstellt, und vergleichen Sie die alte Version mit der neuen.

[Einführung und Governance](/info/adoption-governance.html) behandelt Rollen, Pilotprojekte und sinnvolle Messgrößen.

## Wurde Lolly mit „Vibe Coding“ entwickelt?

Menschen und KI-Modelle haben Lolly gemeinsam gebaut. Ein Mensch hat die Architektur entworfen, den Code geprüft und die Gestaltung geleitet. Mehrere Modelle verschiedener Unternehmen halfen bei Code, Recherche und an vielen Stellen beim Inhalt.

Eine Sicherheitsmeldung der Stufe hoch oder kritisch in Lollys Abhängigkeiten blockiert ein Release. Eine Ausnahme braucht eine Genehmigung und eine schriftliche Begründung. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) listet die aktuellen Ausnahmen auf und erklärt, wie Sie eine Schwachstelle melden.

Der Build lehnt außerdem Formulierungen ab, die maschinell klingen, in den Code-Kommentaren, der App und dieser Dokumentation, damit der Text schlicht bleibt. Eine Nebenwirkung ist, dass ein Detektor schwerer erkennen kann, welchen Text ein Modell geschrieben hat. Das war nicht unsere Absicht.

**Offenlegung zum Einsatz generativer KI:**

- **Von LLMs geschriebener Code:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (diese Liste kann wachsen)
- **Recherche mit LLMs:** Gemini 3.1, Fable, Codex Astra
- **Dokumentation:** Sonnet 5
- **Open-Source-Bibliotheken:** Die jeweiligen Autorinnen und Autoren, genannt in der SBOM, in Kommentaren und Dateiköpfen

Diese Liste enthält keine Modelle, die direkt in Lolly eingebunden sind.

**Menschliche Beiträge:**
- **Ideen, Prüfung und Feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, die Penpot Community, Tim Hildred (Liste nicht vollständig)
- **Architektur, Art Direction & Aufräumen von KI-Müll:** Andy Fitzsimon

## Wo sind die Tools im SUSE-Design geblieben?

Sie liegen in einem privaten Repository, weil sie SUSEs Marken enthalten. Eine öffentliche Kopie von Lolly hat die allgemeinen Tools und ein leeres Designsystem, das Sie selbst füllen.

## Wonach schmeckt das Lolly-Logo?

Limette, Minze oder Apfel, je nachdem, wen Sie fragen.

## Was versteht Lolly unter Inhaltssouveränität?

Sie kontrollieren, wie Ihre Inhalte erstellt, gespeichert und bewegt werden und durch welche Systeme sie gehen. [Inhaltssouveränität](/info/content-sovereignty.html) erklärt jede Kontrolle und ihre Grenzen.

## Können wir unser bestehendes DAM behalten?

Ja. Ein unterstütztes DAM kann das führende System bleiben, während Lolly Work ausgewählte Assets mit Lolly-Tools verbindet. Der Zugriff auf die Quelle, erlaubte Änderungen, Nutzungsrechte und die Freigabe der fertigen Ausgabe sind getrennte Entscheidungen. [Lolly mit Ihrem bestehenden DAM verwenden](/info/use-with-dam.html) erklärt das Zusammenspiel, und [SUSEs Erfahrungen mit Brandfolder](/info/suse-brandfolder.html) dokumentiert die erfolgreiche Nutzung während der Einführung.
