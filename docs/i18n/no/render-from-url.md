# Tegn et bilde fra en nettadresse

Skriv innstillingene til et verktøy i en adresse, så svarer lolly.tools med en SVG eller en PNG. Bruk adressen i en README eller en wiki. Du trenger verken konto eller nøkkel.

Denne adressen lager bildet nedenfor:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Adressen

| Del | Eksempel |
|---|---|
| Verktøyet | `gradient`, `wordmark`, `qr-code` |
| Formatet | `.svg` eller `.png` |
| Innstillingene | `?color1=fac044&color2=ef9275` |

Hver innstilling heter det samme som i verktøyets egen lenke, og `&` binder dem sammen. Åpne et verktøy, endre utseendet og kopier det som står etter `?` i adressefeltet.

<!--i:eti-image-->
## På en side

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Adressen er offentlig
Serverens logger tar vare på adressen. Ikke legg et navn, en e-postadresse eller et passord i den.
:::

<!--i:eti-eye-->
## Hvilke verktøy som virker

Serveren har ingen nettleser, så den tegner verktøyene som består av én tegning: QR Code, Wordmark, Gradient og Logo Wall. Gradient finnes bare som SVG. Et verktøy som setter opp en side, som Design eller Chart, trenger en nettleser. Dem kan du tegne på tre måter:

- **En delingslenke.** `https://lolly.tools/t/chart?…` åpner arbeidet i leserens egen nettleser.
- **[Kommandolinjen](/info/cli-rendering.html).** Én kommando skriver filen.
- **[MCP](/info/mcp.html).** En agent ber om bildet.

Vil du bruke adressen på din egen server, kan du lese om [direktelenker til gjengivelser](/info/mcp.html#hot-link-render-urls). Der står også grensene og reglene for mellomlagring.
