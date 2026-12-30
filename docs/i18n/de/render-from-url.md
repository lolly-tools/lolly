# Ein Bild über eine Webadresse zeichnen

Schreiben Sie die Einstellungen eines Tools in eine Adresse, und lolly.tools antwortet mit einem SVG oder PNG. Verwenden Sie die Adresse in einer README oder einem Wiki. Sie brauchen weder Konto noch Schlüssel.

Diese Adresse erzeugt das Bild darunter:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Die Adresse

| Teil | Beispiel |
|---|---|
| Das Tool | `gradient`, `wordmark`, `qr-code` |
| Das Format | `.svg` oder `.png` |
| Die Einstellungen | `?color1=fac044&color2=ef9275` |

Jede Einstellung heißt genauso wie im eigenen Link des Tools, und `&` verbindet sie. Öffnen Sie ein Tool, ändern Sie das Aussehen und kopieren Sie den Teil nach `?` aus der Adressleiste.

<!--i:eti-image-->
## In einer Seite

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Die Adresse ist öffentlich
Die Adresse bleibt in den Protokollen des Servers. Schreiben Sie keinen Namen, keine E-Mail-Adresse und kein Passwort hinein.
:::

<!--i:eti-eye-->
## Welche Tools funktionieren

Der Server hat keinen Browser. Er zeichnet deshalb nur Tools, die aus einer einzigen Zeichnung bestehen: QR Code, Wordmark, Gradient und Logo Wall. Gradient gibt es nur als SVG. Ein Tool mit Seitenlayout wie Design oder Chart braucht einen Browser. So zeichnen Sie diese Tools:

- **Ein Freigabelink.** `https://lolly.tools/t/chart?…` öffnet das Design im Browser der Person, die den Link anklickt.
- **[Die Befehlszeile](/info/cli-rendering.html).** Ein Befehl schreibt die Datei.
- **[MCP](/info/mcp.html).** Ein Agent fordert das Bild an.

Um die Adresse auf Ihrem eigenen Server zu betreiben, lesen Sie [Render-URLs direkt einbinden](/info/mcp.html#hot-link-render-urls). Dort stehen auch die Grenzen und die Cache-Regeln.
