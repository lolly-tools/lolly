# Gumuhit ng larawan mula sa web address

Ilagay sa address ang mga setting ng tool, at sasagot ang lolly.tools ng SVG o PNG. Gamitin ang address sa README o wiki. Hindi mo kailangan ng account o key.

Ginagawa ng address na ito ang larawan sa ibaba:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Ang address

| Bahagi | Halimbawa |
|---|---|
| Ang tool | `gradient`, `wordmark`, `qr-code` |
| Ang format | `.svg` o `.png` |
| Mga setting nito | `?color1=fac044&color2=ef9275` |

Kapareho ng pangalan ng bawat setting ang nasa sariling link ng tool, at `&` ang nagdurugtong sa mga ito. Magbukas ng tool, baguhin ang hitsura at kopyahin ang bahagi pagkatapos ng `?` sa address bar.

<!--i:eti-image-->
## Sa isang pahina

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Pampubliko ang address
Nananatili sa mga log ng server ang address. Huwag maglagay doon ng pangalan, email o password.
:::

<!--i:eti-eye-->
## Aling mga tool ang gumagana

Walang browser ang server, kaya ang mga tool na iisang drawing lang ang iginuguhit nito: QR Code, Wordmark, Gradient at Logo Wall. SVG lang ang Gradient. Kailangan ng browser ang tool na nag-aayos ng pahina, tulad ng Design o Chart. Tatlong paraan para iguhit ang mga iyon:

- **Share link.** Binubuksan ng `https://lolly.tools/t/chart?…` ang gawa sa sariling browser ng nagbabasa.
- **[Ang command line](/info/cli-rendering.html).** Isang command ang nagsusulat ng file.
- **[MCP](/info/mcp.html).** Isang agent ang humihingi ng larawan.

Para patakbuhin ang address sa sarili mong server, tingnan ang [Mga render URL na puwedeng i-hot-link](/info/mcp.html#hot-link-render-urls). Nasa seksyong iyon din ang mga limitasyon at panuntunan sa caching.
