# Profile

Geben Sie Ihren Namen und Ihre Kontaktdaten einmal ein, und Tools tragen sie ein: in eine Visitenkarte, eine E-Mail-Signatur, ein Namensschild oder ein Zertifikat. Ihr Profil bleibt auf Ihrem Gerät, und Sie brauchen kein Konto.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Was ein Profil enthält

Öffnen Sie **Einstellungen → Präferenzen → Ihre Angaben**, füllen Sie die gewünschten Felder aus und drücken Sie **Profil speichern**. Jedes Feld ist optional.

![„Ihre Angaben“ in den Einstellungen](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Ihre Angaben** - Name, E-Mail-Adresse, Telefonnummer, Stadt, Land und ein Porträtfoto.
- <!--i:sliders--> **Ihre Einstellungen** - Erscheinungsbild, Farbvariante, Barrierefreiheit und [die übrigen Einstellungen](/info/dashboard.html).
- <!--i:folder--> **Ihre Arbeit** - gespeicherte Sitzungen, hochgeladene Bilder und Aktivitätszähler.

<!--i:eti-pen-->
## Wie Tools Ihr Profil verwenden

**Um Felder auszufüllen.** Ein Tool, das Ihren Namen braucht, beginnt mit Ihrem. Ändern Sie den Wert im Tool, bleibt Ihr Profil gleich.

**Um Sie zu nennen.** Schalten Sie **Meine Daten zum Erstellen verwenden** ein, um Ihren Namen und Ihre Kontaktdaten in exportierte Dateien und Lolly Batch-Läufe zu schreiben. Der Schalter ist aus, bis Sie ihn einschalten. Auch dann vermerkt die Datei weiterhin, dass sie mit Lolly erstellt wurde.

<!--i:eti-users-->
## Sie selbst, ein Team oder eine Rolle

Ein Profil kann für Sie, ein Team oder eine Rolle gelten. Für ein Team verwenden Sie den gemeinsamen Namen, das Gruppenpostfach und das Logo und senden allen dieselbe Profildatei. Für eine Rolle, etwa die Eventleitung, laden Sie das Profil für die Veranstaltung und kehren danach zu Ihrem eigenen zurück.

<!--i:eti-copy-->
## Mehrere behalten, eines verwenden

Lolly verwendet immer nur ein Profil. Zum Wechseln öffnen Sie **Einstellungen → Präferenzen → Speicher**:

::: steps
- <!--i:eti-download--> **Dieses speichern** Drücken Sie **Meine Daten exportieren** und benennen Sie die `.zip`-Datei nach dem Profil.
- <!--i:eti-trash--> **App leeren** Drücken Sie **Alle meine Daten löschen**.
- <!--i:eti-upload--> **Das andere laden** Drücken Sie **Daten importieren…** und wählen Sie dessen Datei.
:::

::: warning Exportieren Sie vor dem Löschen
**Alle meine Daten löschen** entfernt Ihre gespeicherte Arbeit von diesem Gerät. Die exportierte Datei ist Ihre Kopie.
:::

::: details Zwei Profile gleichzeitig und Import ohne Löschen
Für zwei Profile gleichzeitig verwenden Sie ein zweites Browserprofil, ein zweites Benutzerkonto oder eine zweite installierte Kopie der Web-App.

Wenn Sie importieren, ohne vorher zu löschen, werden beide zusammengeführt. Sitzungen und Bilder kommen hinzu, und wo beide eine Fassung haben, bleibt die spätere. Ihre eigenen Angaben bleiben, und leere Felder übernehmen die Werte aus der Datei. [Ihre Arbeit auf ein anderes Gerät übertragen](/info/find-your-work.html#move-your-work-to-another-device) listet auf, was die Datei enthält.
:::

<!--i:eti-lock-->
## Datenschutz

Ihr Profil ist auf diesem Gerät gespeichert. Ihre Angaben können das Gerät in einer Sicherung oder Sync-Kopie verlassen, in Inhalten, die Sie teilen oder exportieren, und wenn Sie sich für Content Credentials registrieren.

**Alle meine Daten löschen** leert dieses Gerät. Kopien bei Ihrem Speicheranbieter oder Ihrer Organisation werden nicht gelöscht. Siehe [Datenschutzerklärung](/info/privacy.html).

::: details Profile in einer Organisation mit Lolly Work
Wenn Sie sich beim [Lolly einer Organisation](/info/organisation.html) anmelden, kann deren Richtlinie Profilfelder ausfüllen oder sperren. Ein gesperrtes Feld trägt ein Schloss.

Eine Teamprofildatei macht niemanden zum Mitglied und ersetzt kein Arbeitskonto. **Meine Daten zum Erstellen verwenden** steuert die Nennung in Ihren Exporten. Anmeldung, geteilte Arbeit, Telemetrie und Audit-Aufzeichnungen [sind davon getrennt](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profil, Designsystem und Fähigkeiten

- **Profil** - Sie, Ihr Team oder Ihre Rolle.
- **Designsystem** - die Farben, Schriften und Logos, die jedes Tool verwendet. Siehe [Lolly Design System Setup](/info/brand-studio.html).
- **Fähigkeiten** - die Funktionen und Tools der App.
- **Inhaltsprofil** - eine Build-Einstellung, die Tools und Katalog einer Bereitstellung festlegt. Siehe [Glossar](/info/glossary.html).
- **`profile` in einem Link** - das [Farbprofil](/info/url-parameters.html#print) eines Exports.
- **Verifizierte Identität** - ein optionales Zertifikat, das Ihre E-Mail-Adresse mit Ihren signierten Exporten verknüpft. **Meine Daten zum Erstellen verwenden** legt fest, ob es eingebettet wird. Siehe [Content Credentials](/info/content-credentials-identity.html).

Für Tool-Autoren gibt es [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) und [`host.profile`](/info/host-api.html#host-profile).
:::
