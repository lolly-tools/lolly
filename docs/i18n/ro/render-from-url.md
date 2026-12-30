# Desenează o imagine dintr-o adresă web

Pune setările unui instrument într-o adresă, iar lolly.tools răspunde cu un SVG sau un PNG. Folosește adresa într-un README sau într-un wiki. Nu ai nevoie de cont și nici de cheie.

Această adresă face imaginea de mai jos:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Adresa

| Parte | Exemplu |
|---|---|
| Instrumentul | `gradient`, `wordmark`, `qr-code` |
| Formatul | `.svg` sau `.png` |
| Setările lui | `?color1=fac044&color2=ef9275` |

Fiecare setare are același nume ca în linkul instrumentului, iar `&` le leagă. Deschide un instrument, schimbă aspectul și copiază partea de după `?` din bara de adrese.

<!--i:eti-image-->
## Într-o pagină

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Adresa este publică
Jurnalele serverului păstrează adresa. Nu pune în ea un nume, un e-mail sau o parolă.
:::

<!--i:eti-eye-->
## Ce instrumente merg

Serverul nu are browser, așa că desenează instrumentele formate dintr-un singur desen: QR Code, Wordmark, Gradient și Logo Wall. Gradient merge doar ca SVG. Un instrument care așază o pagină, precum Design sau Chart, are nevoie de un browser. Le poți desena pe acestea în trei feluri:

- **Un link de partajare.** `https://lolly.tools/t/chart?…` deschide materialul chiar în browserul cititorului.
- **[Linia de comandă](/info/cli-rendering.html).** O singură comandă scrie fișierul.
- **[MCP](/info/mcp.html).** Un agent cere imaginea.

Ca să folosești adresa pe propriul server, vezi [URL-uri de randare pentru legături directe](/info/mcp.html#hot-link-render-urls). Tot acolo găsești limitele și regulile de cache.
