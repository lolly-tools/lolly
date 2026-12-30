# Einen QR-Code mit Ihrem Logo erstellen

Erstellen Sie einen QR-Code in Ihren Farben, mit Ihrem Logo in der Mitte. Der Code öffnet Ihre Adresse direkt und läuft nie ab. Sie brauchen kein Konto.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Den Code erstellen

1. Öffnen Sie [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Ersetzen Sie die Adresse unter **URL** durch Ihre eigene, beginnend mit `https://`.
3. Stellen Sie **Modulfarbe** und **Hintergrund** ein. Nehmen Sie eine dunkle Farbe auf einer hellen, damit Smartphones den Code lesen können.
4. Wählen Sie unter **Logo** Ihr Logo bei **Centre logo** aus.
5. Stellen Sie unter **Modules** die **Fehlerkorrektur** auf **Hoch (30%)**. So lässt sich der Code auch mit einem Logo darauf scannen.

Unter **Modules** ist **Ruhezone** der leere Rand um den Code. Lassen Sie ihn bei 4 oder mehr. **Encodes** unter **Setup** erstellt Codes für ein WLAN, eine Kontaktkarte oder einen Kalendertermin.

<!--i:eti-download-->
## Die Datei herunterladen

Drücken Sie **Export** und wählen Sie ein Format:

- <!--i:document--> **SVG oder PDF** für den Druck, in jeder Größe.
- <!--i:photos--> **PNG** für einen Bildschirm oder eine Nachricht.

<!--i:eti-user-check-->
## Den Code testen

Scannen Sie die Datei mit einem Smartphone, bevor Sie den Code weitergeben. Testen Sie für den Druck ein Exemplar in der endgültigen Größe.

<!--i:eti-repeat-->
## Viele Codes erstellen

Setzen Sie in jede Zeile einer Tabelle eine Adresse, und [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) erstellt für jede Zeile eine Datei. Über die [Befehlszeile](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Einen Code lesen

Stellen Sie **Modus** auf **Scan**, um einen Code von Ihrer Kamera, aus einem Bild oder aus seinem Text zu lesen.
