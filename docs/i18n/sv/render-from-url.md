# Rita en bild från en webbadress

Skriv ett verktygs inställningar i en adress, så svarar lolly.tools med en SVG eller PNG. Använd adressen i en README eller en wiki. Du behöver varken konto eller nyckel.

Den här adressen ger bilden nedanför:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Adressen

| Del | Exempel |
|---|---|
| Verktyget | `gradient`, `wordmark`, `qr-code` |
| Formatet | `.svg` eller `.png` |
| Dess inställningar | `?color1=fac044&color2=ef9275` |

Varje inställning har samma namn som i verktygets egen länk, och `&` binder ihop dem. Öppna ett verktyg, ändra utseendet och kopiera delen efter `?` från adressfältet.

<!--i:eti-image-->
## På en sida

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Adressen är offentlig
Serverns loggar sparar adressen. Skriv inte namn, e-postadresser eller lösenord i den.
:::

<!--i:eti-eye-->
## Vilka verktyg som fungerar

Servern har ingen webbläsare, så den ritar verktygen som består av en enda teckning: QR Code, Wordmark, Gradient och Logo Wall. Gradient finns bara som SVG. Ett verktyg som bygger upp en sida, som Design eller Chart, behöver en webbläsare. Så här kan du rita dem i stället:

- **En delningslänk.** `https://lolly.tools/t/chart?…` öppnar designen i läsarens egen webbläsare.
- **[Kommandoraden](/info/cli-rendering.html).** Ett kommando skriver filen.
- **[MCP](/info/mcp.html).** En agent ber om bilden.

Vill du ha adressen på din egen server, se [Direktlänkade renderingsadresser](/info/mcp.html#hot-link-render-urls). Där finns också gränserna och reglerna för cachning.
