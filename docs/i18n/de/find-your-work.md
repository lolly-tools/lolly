# Ihre Arbeit finden und wiederherstellen

Lolly behält Ihre Arbeit in dem Browser oder der App, die Sie verwendet haben. Suchen Sie Ihren Fall in der Tabelle:

| Was Sie getan haben | Wo Sie suchen |
|---|---|
| **Speichern unter** oder **Speichern** gedrückt | [**Projekte**](#find-something-you-saved) |
| **Herunterladen** gedrückt | Ihr [Download-Ordner](#find-a-file-you-downloaded) und **Assets** |
| Nicht gespeichert, in einem [Tool, das während der Arbeit speichert](#which-tools-save-as-you-work) | **Projekte** und [**Verlauf**](#go-back-to-an-earlier-version) |
| Nicht gespeichert, in einem anderen Tool | Der Tab, in dem Sie gearbeitet haben, bis Sie ihn schließen |
| In der App gelöscht | [**Papierkorb**](#get-back-something-you-deleted), 30 Tage lang |

::: figure find-your-work-places
Wo Lolly Ihre Arbeit aufbewahrt
:::

Wenn [Sync](/info/sync.html) eingeschaltet ist, haben auch Ihre anderen Geräte Ihre Arbeit.

::: details Geteilte Arbeit in Lolly Work finden (optional)
Melden Sie sich beim Lolly Ihrer Organisation an und sehen Sie unter **Projekte → Teamprojekte** nach. Sie sehen die Sitzungen, auf die Sie Zugriff haben, auf jedem Gerät. Ihre persönliche Arbeit kommt durch die Anmeldung nicht zurück.

Warten Sie bei einer [Zusammenarbeit über Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional) auf **Saved to work**, bevor Sie gehen. Wenn ein geteiltes Projekt fehlt, prüfen Sie, ob Sie im richtigen Arbeitsbereich sind, und fragen Sie dann den Betreiber nach dem Zugriff. Das Löschen der Browserdaten entfernt die Kopie auf dem Server der Organisation nicht.
:::

<!--i:eti-search-->
## Etwas Gespeichertes finden

1. Drücken Sie oben links im Tool auf **Start**.
2. Öffnen Sie den Tab **Projekte**, auf einem Smartphone das Ordnersymbol.
3. Öffnen Sie den Ordner des Projekts, oder tippen Sie in die Suchleiste am unteren Bildschirmrand.

Ein Element trägt den Dateinamen, den Sie eingegeben haben, oder sonst den Namen seines Tools. Wenn Sie es öffnen, sind alle Einstellungen wieder da.

Wenn Sie ein Element nicht finden:

- Sehen Sie im [Papierkorb](#get-back-something-you-deleted) nach.
- Die Suche in einem Ordner umfasst diesen Ordner und seine Unterordner. Wählen Sie **Alle Projekte durchsuchen …**, um auch im Rest zu suchen.
- Ein anderer Browser, ein privates Fenster oder ein anderes Gerät beginnt leer. Verwenden Sie [Sync](/info/sync.html), oder [übertragen Sie Ihre Arbeit](#move-your-work-to-another-device).
- Prüfen Sie, welches Konto und welcher Arbeitsbereich geöffnet sind.

::: details Mit Projekten arbeiten

- **Ordner.** Legen Sie Sitzungen in Ordner und Ordner in Ordner. Ziehen Sie eine Kachel auf einen Ordner, oder wählen Sie **Verschieben nach…**. Eine Meldung bietet dann **Rückgängig** an.
- **Ansichtsoptionen**, die Schaltfläche mit den Reglern oben rechts, enthält **Raster**, **Karte** und **Liste**. Sortieren Sie nach Name, Hinzufügedatum, letzter Änderung, Größe oder, in einem Ordner, nach Tool.
- **Neues Asset** öffnet die Auswahl. Mit **Vorlagen** beginnen Sie mit einer gespeicherten Vorlage.
- **Mehrere auswählen …** am Computer: Haken Sie Kacheln an, ziehen Sie einen Rahmen darum oder klicken Sie bei gedrückter Umschalttaste. Wählen Sie dann **Auswahl rendern**, **Verschieben nach…**, **Neuer Ordner** oder **Löschen**.
- **Gemeinsam bearbeiten** öffnet zwei bis acht Sitzungen nebeneinander. **Als Tabelle bearbeiten** öffnet jede Auswahl als Zeilen im Batch-Raster.
- **Ordner rendern** exportiert jede Sitzung in einem Ordner und seinen Unterordnern als eine `.zip`.
- **Das Menü einer Kachel** enthält **Link teilen**, **Umbenennen**, **Duplizieren** und **Verschieben nach…**. Klicken Sie mit der rechten Maustaste auf die Kachel, oder drücken Sie auf dem Smartphone **•••**. Ein Link enthält keine Bilder von Ihrem Gerät. Siehe [Ihre Arbeit teilen](/info/using.html#sharing-your-work).
- **Sitzungen anzeigen** zeigt nur Arbeiten aus bestimmten Tools. Haken Sie die Tools vorher in der Galerie an.

![Ansichtsoptionen in „Projekte“](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Wenn Sie den Tab geschlossen oder das Tool verlassen haben

- **Sie haben den Tab geschlossen.** Nicht gespeicherte Arbeit ist weg, außer in [Tools, die während der Arbeit speichern](#which-tools-save-as-you-work). Diese Arbeit öffnen Sie über **Projekte**.
- **Sie haben die Seite neu geladen.** Ihre Einstellungen kommen zurück. In einem Tool, das nicht während der Arbeit speichert, gehen Bilder und Dateien von Ihrem Gerät verloren, ebenso einzeiliger Text mit mehr als 150 Zeichen.
- **Sie haben in der App „Start“ oder die Zurück-Schaltfläche gedrückt.** Lolly fragt nach nicht gespeicherten Änderungen. **Save & leave** speichert sie, und **Trotzdem verlassen** verwirft sie.

::: warning Beim Schließen des Tabs wird nicht nachgefragt
Wenn Sie den Tab schließen, neu laden oder die Zurück-Schaltfläche des Browsers drücken, wird nie nachgefragt. Drücken Sie **Speichern unter** oder **Speichern** im Export-Panel, bevor Sie ein Tool verlassen.
:::

**Wenn Sie aus Versehen „Trotzdem verlassen“ gewählt haben**, öffnen Sie die Seite **Verlauf**, suchen Sie die Bearbeitung unter **Änderungen** und drücken Sie **Als Kopie öffnen**. Der Verlauf behält verworfene Änderungen 30 Tage lang, nur in Tools, die während der Arbeit speichern.

::: details Welche Tools während der Arbeit speichern
In der Web-App speichert jedes Tool, das ein Dokument erstellt, während der Arbeit, etwa Lolly Design, Lolly Chart, Text und QR Code. Mit Ihrer ersten Änderung kommt die Arbeit in **Projekte**.

Diese speichern nicht während der Arbeit:

- Tools, die eine von Ihnen mitgebrachte Datei bearbeiten, etwa Redact oder Sign. Lolly behält nie eine Kopie dieser Datei.
- Tools, die aufnehmen, etwa Record und Lolly Screen Capture
- ein Tool, bei dem es nichts zu ändern gibt, etwa Countdown
- die Desktop- und Mobil-Apps
- jedes Tool, solange Sie live mit jemandem zusammenarbeiten

Wenn Sie das Tool erneut vom Startbildschirm aus öffnen, beginnen Sie eine neue Arbeit. Die frühere öffnen Sie über **Projekte**.

**3D und Lolly Darkroom** behalten keine Datei, die Sie darin laden, etwa ein 3D-Modell oder eine LUT. Bewahren Sie das Original auf, denn das Tool fragt wieder nach dieser Datei.

**Mit eingeschaltetem Sync** kommt die Arbeit auf Ihre anderen Geräte. Ihre früheren Versionen bleiben auf dem Gerät, auf dem sie entstanden sind.

**In zwei Tabs** gilt der zuletzt gespeicherte Stand. Die andere Arbeit liegt im Verlauf unter **Geschützte Entwürfe**, mit **Entwurf als Kopie öffnen**.
:::

::: details Wann Sie von Hand speichern müssen
Ein Hinweis neben den Bearbeitungselementen zeigt, was Sie aufbewahren sollten.

- **Ein Tool, das Ihre Datei bearbeitet:** Speichern Sie Ihre Einstellungen und behalten Sie die Originaldatei.
- **Ein Aufnahme-Tool oder ein Utility ohne Speichern:** Speichern oder laden Sie das Ergebnis herunter, bevor Sie gehen.
- **Eine private Zusammenarbeit, der Sie beigetreten sind:** Sie haben eine vorübergehende Kopie. Speichern Sie Ihre eigene, bevor die Sitzung endet. Das Dokument und seinen Verlauf behält die Person, die Sie eingeladen hat.
:::

<!--i:eti-download-->
## Eine heruntergeladene Datei finden

Sehen Sie in der Download-Liste Ihres Browsers nach. Lolly erfährt nicht, wohin der Browser die Datei gelegt hat.

Wenn keine Datei erschienen ist, drücken Sie unter **Herunterladen** auf **Download wiederholen**, bevor Sie das Tool verlassen. In Chrome, Edge und anderen Chromium-Browsern können Sie mit **Datei speichern …** einen Ordner wählen.

Lolly behält außerdem:

- **Eine Kopie der Datei**, in **Assets** unter **Ihre Uploads**. Bei einem Video oder einer Datei über 50 MB wird vorher gefragt, und eine ZIP wird nicht kopiert. Um die Kopien abzustellen, schalten Sie **Meine Renderings in meiner Bibliothek speichern** unter **Einstellungen → Präferenzen → Ihre Renderings** aus.
- **Die Einstellungen Ihrer letzten 24 Downloads**, in **Projekte** unter **Letzte Exporte**. Bilder und Dateien von Ihrem Gerät sind nicht enthalten.

::: details In den Desktop- und Mobil-Apps

- **Desktop:** Dateien landen in einem Ordner **Lolly** in Ihrem Ordner **Downloads**. Drücken Sie unter **Herunterladen** auf **Im Ordner anzeigen**, oder wählen Sie **Open Exports Folder** im Menü **Window** oder **Exports**. Eine zweite Datei mit demselben Namen wird als „name (1)“ gespeichert.
- **iPhone und iPad:** Bilder und Videos kommen in **Fotos**. Jede Datei liegt außerdem in der App **Dateien** unter **Lolly**. Lolly kann zu Fotos hinzufügen, Ihre Mediathek aber nicht lesen. Bei anderen Dateien oder ohne Berechtigung öffnet sich das Teilen-Menü. Die Berechtigung ändern Sie auf Ihrem Gerät unter **Einstellungen → Apps → Lolly → Fotos**.
- **Android:** Das Teilen-Menü öffnet sich. Wählen Sie, wohin die Datei geht.

Auf iPhone, iPad und Android ersetzt eine neue Datei eine frühere mit demselben Namen.
:::

<!--i:eti-history-->
## Zu einer früheren Version zurückgehen

In [Tools, die während der Arbeit speichern](#which-tools-save-as-you-work):

1. Drücken Sie **Verlauf**, die Uhr neben **Rückgängig** und **Wiederholen**. Auf einem Smartphone drücken Sie zuerst **•••**.
2. Suchen Sie die Version nach Datum und Uhrzeit.
3. Drücken Sie **Als Kopie öffnen**. Die Kopie liegt in **Projekte**, und die geöffnete Arbeit bleibt, wie sie ist.

Um eine Version zu behalten, drücken Sie **Name version**, geben einen Namen ein und drücken **Keep milestone**.

In jedem Tool geht **Rückgängig** durch Ihre letzten 100 Änderungen zurück, bis Sie das Tool verlassen oder neu laden. Mit eingeschaltetem Sync setzt [**Eine frühere Kopie wiederherstellen**](/info/sync.html#how-sync-keeps-your-work-safe) alles auf dem Gerät auf einen früheren Tag zurück.

::: details Das Panel „Verlauf“ und die Seite „Verlauf“
**Das Panel.** In Lolly Design steht **Verlauf** in der oberen Leiste. In Tools ohne **Rückgängig** steht er neben **Start**.

- Zeilen mit **Automatischer Checkpoint** entstehen, während Sie arbeiten. Zeilen mit **Gespeicherte Version** sind die Zeitpunkte, zu denen Sie gespeichert haben.
- **Geschützte Entwürfe** enthält Ihre letzten Änderungen zwischen Checkpoints.
- **Lolly Compare** und **Assets prüfen** helfen Ihnen bei der Wahl einer Version.
- **Gesamter Verlauf auf diesem Gerät** zeigt jede Arbeit.

**Die Seite.** In der Web-App drücken Sie die Uhr oben rechts auf dem Startbildschirm oder öffnen `#/history`.

- **Zuletzt verwendet** enthält Ihre Arbeiten, mit **Fortsetzen**.
- **Änderungen** enthält Checkpoints, Downloads und Ergebnisse aus Convert. Ein Download hat **Reopen settings**.
- **Milestones** enthält benannte Versionen.

In den Desktop- und Mobil-Apps öffnet die Uhr **Ihre letzten Arbeiten** mit den zuletzt gespeicherten Sitzungen und Exporten.

**Wie lange Versionen bleiben.** Lolly behält einen automatischen Checkpoint pro Minute für die letzte Stunde, einen pro Stunde für den letzten Tag, einen pro Tag für 30 Tage und danach einen pro Woche. Gespeicherte und benannte Versionen bleiben alle. Wenn Sie eine Arbeit löschen, kommen ihre Versionen in den **Papierkorb**.

Wenn der Verlauf voll ist, entfernt Lolly zuerst die ältesten automatischen Checkpoints von Arbeiten, die Sie 30 Tage nicht geöffnet haben. Ein gespeicherter Stand bleibt trotzdem als aktuelle Arbeit erhalten, und der Verlauf zeigt einen Hinweis, wenn er diesen Stand nicht als Version behalten konnte.
:::

<!--i:eti-folder-move-->
## Ihre Arbeit auf ein anderes Gerät übertragen

| Ziel | Verwenden Sie |
|---|---|
| Ihre Geräte auf demselben Stand halten | [Sync](/info/sync.html) |
| Alles einmal übertragen | **Meine Daten exportieren**, siehe unten |
| Ein Design oder Projekt senden | [Eine .lolly-Datei](/info/using.html#the-lolly-file) |

1. Öffnen Sie auf dem alten Gerät **Einstellungen → Präferenzen → Speicher** und drücken Sie unter **Auf ein anderes Gerät verschieben** auf **Meine Daten exportieren**. Sie erhalten eine `.zip`-Datei.
2. Kopieren Sie die Datei auf das neue Gerät.
3. Drücken Sie auf dem neuen Gerät an derselben Stelle **Daten importieren…**, wählen Sie die Datei und drücken Sie **Importieren**.

Beim Importieren wird nichts gelöscht. Wo beide Geräte dasselbe Element haben, bleibt der spätere Stand. Ihre Angaben auf dem neuen Gerät bleiben, und leere werden ausgefüllt.

::: details Was in der Sicherungsdatei steckt

- **In der Datei:** Ihr Profil, Ordner, Papierkorb, Vorlagen und Favoriten; gespeicherte Sitzungen; hochgeladene Bilder, Schriften und Logos; Kopien Ihrer Downloads; Designsysteme; Einstellungen; Ergebnisse aus Convert; und der Versionsverlauf aus der Web-App.
- **Nicht in der Datei:** Anmeldungen, Schlüssel, die Sync-Passphrase, die Liste der letzten Downloads, Offline-Downloads und KI-Modelle.
- **Der Versionsverlauf** steckt nur in dieser Datei, nicht in Sync oder einer `.lolly`-Datei. Ist er zu groß, bleiben die ältesten automatischen Checkpoints draußen, und der Export zeigt, wie viele.
- **Eine Sync-Kopie** lässt sich ebenfalls mit **Daten importieren…** öffnen. Eine verschlüsselte Kopie braucht Ihre Passphrase.
- **Export my data & render everything** fügt eine zweite ZIP hinzu, mit jeder gespeicherten Sitzung als fertiger Datei.
- **Die Terminal-App** hat ein eigenes Sicherungsformat, das die anderen Apps nicht lesen können.

[Datenübertragung](/info/data-transfer.html) beschreibt das vollständige Format.
:::

<!--i:eti-globe-->
## Wenn Sie Ihre Browserdaten löschen

::: warning Das Löschen der Websitedaten entfernt Ihre Arbeit
Lolly kann Ihre Arbeit nicht zurückholen. Drücken Sie zuerst **Meine Daten exportieren** unter **Einstellungen → Präferenzen → Speicher** und bewahren Sie die Datei an einem anderen Ort auf.
:::

Sie verlieren gespeicherte Arbeit, Bilder, Schriften, Designsysteme, den Versionsverlauf und Offline-Downloads. Behalten werden Sie heruntergeladene Dateien, eine Datei aus **Meine Daten exportieren**, eine [Sync](/info/sync.html)-Kopie und geteilte Links.

![„Speicher“ in den Einstellungen, auf einem Smartphone](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Alle meine Daten löschen** am Ende von „Speicher“ bittet Sie, ein Wort einzugeben, und schaltet Sync aus. Dann wird dasselbe aus dem Browser entfernt, dazu Ihr Profil, Ihre Einstellungen, der Papierkorb, die Ergebnisse aus Convert und die KI-Modelle.

**Wenn der Platz knapp ist**, kann der Browser Lollys Speicher von selbst leeren. Damit er Ihre Arbeit behält, öffnen Sie **Einstellungen → Präferenzen → Offline verfügbar** und drücken **Downloads schützen**. Steht dort **Protected**, hat der Browser zugestimmt. Wenn nicht, bewahren Sie einen aktuellen Export auf.

Wenn Sie einen Webbrowser leeren, bleiben die Desktop- und Mobil-Apps davon unberührt. Unter [Einstellungen](/info/dashboard.html#storage) finden Sie die Schaltflächen, die Platz schaffen.

::: details Wo die Desktop- und Mobil-Apps gespeicherte Sitzungen aufbewahren
Für jede gespeicherte Sitzung gibt es eine Datei in einem Ordner `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/` oder derselbe Pfad unter `$XDG_DATA_HOME`
- iPhone, iPad und Android: der eigene Speicher der App, den die App „Dateien“ nicht anzeigt

Bilder der Sitzungen liegen in `saved-state/previews/`. Hochgeladene Bilder und Designsysteme liegen im internen Speicher der App. Die Terminal-App und die Befehlszeile [lesen denselben Ordner](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Etwas Gelöschtes zurückholen

Drücken Sie **Rückgängig** in der Meldung nach dem Löschen. Später, innerhalb von 30 Tagen:

1. Öffnen Sie den **Papierkorb** in **Projekte**, unter **Assets → Ihre Uploads** oder unter **Einstellungen → Präferenzen → Speicher**.
2. Drücken Sie neben dem Element **Wiederherstellen**. Es kehrt in seinen Ordner zurück.

Gespeicherte Sitzungen, Ordner, Uploads und Schriften kommen in den Papierkorb, und eine Sitzung behält dort ihren Versionsverlauf. **Endgültig löschen** und **Papierkorb leeren** entfernen Elemente für immer.

::: warning Manches wird sofort gelöscht
Ein Designsystem, ein Logo oder Ihr Profilfoto kommt nicht in den Papierkorb. Auch die Befehlszeile und die Terminal-App löschen sofort.
:::

Was nicht im Papierkorb liegt, kann eine Datei aus **Meine Daten exportieren** oder **Eine frühere Kopie wiederherstellen** in Sync zurückholen.
