# Disegna un'immagine da un indirizzo web

Metti le impostazioni di uno strumento in un indirizzo e lolly.tools risponde con un SVG o un PNG. Usa l'indirizzo in un README o in una wiki. Non ti servono né un account né una chiave.

Questo indirizzo crea l'immagine qui sotto:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## L'indirizzo

| Parte | Esempio |
|---|---|
| Lo strumento | `gradient`, `wordmark`, `qr-code` |
| Il formato | `.svg` o `.png` |
| Le sue impostazioni | `?color1=fac044&color2=ef9275` |

Ogni impostazione ha lo stesso nome che ha nel link dello strumento, e `&` le unisce. Apri uno strumento, cambia l'aspetto e copia la parte dopo `?` dalla barra degli indirizzi.

<!--i:eti-image-->
## In una pagina

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning L'indirizzo è pubblico
I log del server conservano l'indirizzo. Non metterci un nome, un'email o una password.
:::

<!--i:eti-eye-->
## Quali strumenti funzionano

Il server non ha un browser, quindi disegna gli strumenti fatti di un solo disegno: QR Code, Wordmark, Gradient e Logo Wall. Gradient è solo SVG. Uno strumento che impagina, come Design o Chart, ha bisogno di un browser. Ci sono tre modi per disegnarli:

- **Un link di condivisione.** `https://lolly.tools/t/chart?…` apre la creazione nel browser di chi legge.
- **[La riga di comando](/info/cli-rendering.html).** Un solo comando scrive il file.
- **[MCP](/info/mcp.html).** Un agente chiede l'immagine.

Per usare l'indirizzo sul tuo server, leggi [URL di rendering hot-link](/info/mcp.html#hot-link-render-urls). Quella sezione ha anche i limiti e le regole di cache.
