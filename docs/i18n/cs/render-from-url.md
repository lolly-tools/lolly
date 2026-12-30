# Nakresli obrázek z webové adresy

Dej nastavení nástroje do adresy a lolly.tools odpoví souborem SVG nebo PNG. Adresu použij v README nebo na wiki. Nepotřebuješ účet ani klíč.

Tato adresa vytvoří obrázek pod ní:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Adresa

| Část | Příklad |
|---|---|
| Nástroj | `gradient`, `wordmark`, `qr-code` |
| Formát | `.svg` nebo `.png` |
| Jeho nastavení | `?color1=fac044&color2=ef9275` |

Každé nastavení se jmenuje stejně jako ve vlastním odkazu nástroje a spojuje je `&`. Otevři nástroj, změň vzhled a z adresního řádku zkopíruj část za `?`.

<!--i:eti-image-->
## Na stránce

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Adresa je veřejná
Adresa zůstává v protokolech serveru. Nedávej do ní jméno, e-mail ani heslo.
:::

<!--i:eti-eye-->
## Které nástroje fungují

Server nemá prohlížeč, takže kreslí jen nástroje, které tvoří jedna kresba: QR Code, Wordmark, Gradient a Logo Wall. Gradient umí jen SVG. Nástroj, který skládá stránku, například Design nebo Chart, prohlížeč potřebuje. Takový výstup získáš třemi způsoby:

- **Odkaz ke sdílení.** `https://lolly.tools/t/chart?…` otevře práci v prohlížeči čtenáře.
- **[Příkazový řádek](/info/cli-rendering.html).** Soubor zapíše jeden příkaz.
- **[MCP](/info/mcp.html).** O obrázek požádá agent.

Pokud chceš adresu provozovat na vlastním serveru, přečti si [Přímé odkazy na vykreslení](/info/mcp.html#hot-link-render-urls). Najdeš tam i limity a pravidla pro mezipaměť.
