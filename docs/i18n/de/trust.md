# Vertrauen

Lolly erstellt Ihre Dateien auf Ihrem eigenen Gerät. Diese Anleitungen erklären, wie das funktioniert und wie Sie es selbst prüfen.

> **Das Internet ist bei Lolly eine Option: Nutzen Sie es, wenn es hilft, und behalten Sie immer die Kontrolle.** Eine Schrift, die Sie auswählen, ein Ort, den Sie nachschlagen, ein Link, den Sie teilen: Online geschieht nur etwas, weil Sie es veranlasst haben. Nichts, was Sie erstellen, verlässt Ihr Gerät, es sei denn, Sie senden es oder schalten eine Funktion ein, die das tut, etwa Sync. Die App fragt, bevor sie ein KI-Modell für Ihr Gerät herunterlädt, und Lolly Design System Setup fragt, bevor es eine Schrift von Google abruft. Niemand hört mit. Gehen Sie offline, und alles, was Sie haben, funktioniert weiter. **Freiheit ist süß.**

<!--i:eti-checklist-->
## Was Sie heute prüfen können

::: cards
- <!--i:eti-lock--> **[Ihre Dateien bleiben bei Ihnen](/info/privacy.html)** Kein Konto und keine Nutzungsanalyse. Die Datenschutzerklärung listet jede Anfrage auf, die die App stellen kann.
- <!--i:eti-stamp--> **[Woher eine Datei stammt](/info/content-credentials-identity.html)** Exporte werden standardmäßig mit Content Credentials signiert, und ältere Credentials bleiben erhalten.
- <!--i:eti-search--> **[Versteckte Daten in einer Datei](/info/verify-yourself.html)** Sehen Sie Standort, Namen und Bearbeitungen in einem Foto oder PDF und entfernen Sie sie dann.
- <!--i:eti-sparkles--> **[Was KI erstellt hat](/info/ai-features.html)** Bilder, die Lolly generiert, werden als KI-erzeugt gekennzeichnet.
- <!--i:eti-award--> **[Wessen Arbeit Sie verwendet haben](/info/creative-rights.html)** Lolly erfasst die Lizenz jeder Quelle und listet die Nennungen auf, die Sie brauchen.
- <!--i:eti-globe--> **[Was ein Server sehen kann](/info/server-surface.html)** Jeder Dienst, was er erhält und wie lange er die Daten behält.
:::

<!--i:eti-stamp-->
## Eine beliebige Datei prüfen

Ziehen Sie eine Datei auf [Lolly Verify](/#/verify). Die Prüfung läuft auf Ihrem Gerät.

![Lolly Verify mit einem von KI erstellten Gewitterbild. Das Credential ist intakt und die Datei unverändert](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Was Lolly Verify prüft](/info/what-verify-checks.html) erklärt jedes Ergebnis.

<!--i:eti-building-->
## Wenn Ihre Organisation den Server betreibt

Ein Lolly Work-Server führt ein Audit-Log über Anmeldungen und andere geregelte Aktionen wie Freigaben. Er erfasst auch, welche App-Versionen sich verbinden und, solange Sie angemeldet sind, von welchen Geräten. Nutzungszahlen enthalten Tool-IDs und Dateiformate, nie Ihre Eingaben, und Ihre Organisation kann sie ausschalten. Die App teilt Ihnen das beim Verbinden mit. Siehe [Telemetrie und Dashboards](/info/work-telemetry.html).

<!--i:eti-search-->
## Alle Anleitungen

::: cols
## Ihre Dateien und Daten

- [Datenschutzerklärung](/info/privacy.html)
- [Selbst überprüfen](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Kreativrechte und Credits](/info/creative-rights.html)
- [Ihre Arbeit übertragen](/info/data-transfer.html)
- [Inhaltssouveränität](/info/content-sovereignty.html)

## Woran wir glauben

- [Grundsätze](/info/tenets.html)
- [Unsere Haltung zu KI](/info/ai-stance.html)
- [Input, keine Imitation](/info/input-not-impersonation.html)
- [Lolly ohne KI](/info/without-ai.html)
- [Inklusives Design](/info/inclusive-design.html)
- [Der Deal, dem wir nie zugestimmt haben](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [Auf den Schultern von Riesen](/info/shoulders-of-giants.html)

## Für eine Sicherheitsprüfung

- [Sicherheit und Verifizierung](/info/security.html)
- [Bedrohungsmodell](/info/threat-model.html)
- [Server-Angriffsfläche](/info/server-surface.html)
- [Sicherheit der Plattform Lolly Work](/info/work-security-platform.html)
- [Wo Daten gespeichert werden](/info/work-data-lifecycle.html)
- [KI-Kennzeichnung und der EU AI Act](/info/eu-ai-act.html)
- [Jedes Format, das Lolly liest](/info/parser-inventory.html)
- [KI-Hinweise in Lolly Verify](/info/verify-ai-evidence.html)
- [Content Credentials im Detail](/info/content-credentials-engineering.html)
:::

---

Lolly ist [Open Source](https://github.com/lolly-tools/lolly), und eine veröffentlichte Version bleibt kostenlos nutzbar. [Lolly im Vergleich](/info/positioning.html) nennt die Lizenzen.

**Wir haben Lolly für uns selbst gebaut.** SUSE brauchte Tausende von Dateien im eigenen Markendesign, ohne dafür etwas an externe Dienste weiterzugeben. Also haben wir ein Tool gebaut, das all das auf dem Gerät erledigt, und es als Open Source veröffentlicht, wie alles andere, das wir entwickeln. Wir pflegen es weiter, weil wir es jeden Tag nutzen. **Es gibt keine Verpflichtung:** Alles hier funktioniert mit oder ohne uns.

Haben Sie hier eine Seite gefunden, die nicht zum Code passt? [Öffnen Sie ein Issue](https://github.com/lolly-tools/lolly/issues), und wir beheben den Fehler.
