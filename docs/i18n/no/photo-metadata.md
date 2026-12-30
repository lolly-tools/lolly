# Fjern stedet fra et bilde

Et bilde kan inneholde stedet det ble tatt, tidspunktet og hvilken telefon som ble brukt. Se hva som ligger der, og lagre en ren kopi. Lolly leser bildet på enheten din og laster ingenting opp.

<!--i:eti-checklist-->
## Rens et bilde

::: steps
- <!--i:eti-upload--> **[Åpne Verify](/#/verify)** Slipp bildet på siden.
- <!--i:eti-eye--> **Les hva som ligger der** **Innebygd metadata** viser stedet, enheten og den som tok bildet.
- <!--i:eti-download--> **Trykk på Cleaned copy** Den nye filen er uten de opplysningene.
:::

::: note Et bilde fra iPhone
Et HEIC-bilde kan ikke få en renset kopi ennå. [Konverter det til JPEG](/info/convert/heic-to-jpg/) i stedet. Stedet følger ikke med, med mindre du krysser av for **Keep location**.
:::

<!--i:eti-file-->
## Andre filer

Verify renser JPEG-, PNG-, SVG- og PDF-filer og lydfiler som MP3 og WAV. For et Word-dokument åpner du [Prepare for sharing](/#/prepare) og velger hvilke egenskaper som skal fjernes.

Fra [kommandolinjen](/info/cli-files.html) er den samme jobben én kommando:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Skal du sende et dokument med navn i teksten? [Sladd ordene](/t/redact).
