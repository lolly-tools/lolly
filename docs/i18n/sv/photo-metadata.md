# Ta bort platsen från ett foto

Ett foto kan innehålla platsen där det togs, tiden och telefonen. Se vad som finns i det och spara sedan en ren kopia. Lolly läser fotot på din enhet och laddar inte upp något.

<!--i:eti-checklist-->
## Rensa ett foto

::: steps
- <!--i:eti-upload--> **[Öppna Verify](/#/verify)** Släpp fotot på sidan.
- <!--i:eti-eye--> **Läs vad som finns i det** **Inbäddad metadata** visar plats, enhet och upphovsperson.
- <!--i:eti-download--> **Tryck på Rensad kopia** De uppgifterna finns inte med i den nya filen.
:::

::: note Ett iPhone-foto
Ett HEIC-foto kan inte få en rensad kopia än. [Konvertera det till JPEG](/info/convert/heic-to-jpg/) i stället. Platsen följer inte med om du inte markerar **Keep location**.
:::

<!--i:eti-file-->
## Andra filer

Verify rensar JPEG-, PNG-, SVG- och PDF-filer och ljudfiler som MP3 och WAV. För ett Word-dokument öppnar du [Prepare for sharing](/#/prepare) och väljer vilka egenskaper som ska tas bort.

Från [kommandoraden](/info/cli-files.html) är samma jobb ett enda kommando:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Ska du skicka ett dokument med namn i texten? [Maskera orden](/t/redact).
