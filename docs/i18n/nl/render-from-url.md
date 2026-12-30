# Een afbeelding maken met een webadres

Zet de instellingen van een tool in een adres en lolly.tools antwoordt met een SVG of een PNG. Gebruik het adres in een README of een wiki. Je hebt geen account en geen sleutel nodig.

Dit adres maakt de afbeelding hieronder:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Het adres

| Onderdeel | Voorbeeld |
|---|---|
| De tool | `gradient`, `wordmark`, `qr-code` |
| Het formaat | `.svg` of `.png` |
| De instellingen | `?color1=fac044&color2=ef9275` |

Elke instelling heeft dezelfde naam als in de eigen link van de tool, en `&` verbindt ze. Open een tool, pas de look aan en kopieer in de adresbalk het deel na `?`.

<!--i:eti-image-->
## Op een pagina

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Het adres is openbaar
De logs van de server bewaren het adres. Zet er geen naam, e-mailadres of wachtwoord in.
:::

<!--i:eti-eye-->
## Welke tools werken

De server heeft geen browser. Hij tekent daarom de tools die uit één tekening bestaan: QR Code, Wordmark, Gradient en Logo Wall. Gradient is er alleen als SVG. Een tool die een pagina opmaakt, zoals Design of Chart, heeft een browser nodig. Zo teken je die:

- **Een deellink.** `https://lolly.tools/t/chart?…` opent het ontwerp in de browser van de lezer.
- **[De opdrachtregel](/info/cli-rendering.html).** Eén opdracht schrijft het bestand.
- **[MCP](/info/mcp.html).** Een agent vraagt de afbeelding op.

Wil je het adres op je eigen server gebruiken, lees dan [Render-URL's voor hotlinks](/info/mcp.html#hot-link-render-urls). Daar staan ook de limieten en de regels voor caching.
