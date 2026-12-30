# De locatie uit een foto verwijderen

Een foto kan de plaats, het tijdstip en de telefoon bevatten waarmee hij is gemaakt. Bekijk wat erin zit en bewaar daarna een schone kopie. Lolly leest de foto op je apparaat en uploadt niets.

<!--i:eti-checklist-->
## Een foto opschonen

::: steps
- <!--i:eti-upload--> **[Open Verify](/#/verify)** Zet je foto op de pagina neer.
- <!--i:eti-eye--> **Lees wat erin zit** **Ingesloten metadata** toont de locatie, het apparaat en de maker.
- <!--i:eti-download--> **Druk op Opgeschoonde kopie** In het nieuwe bestand ontbreken die gegevens.
:::

::: note Een foto van een iPhone
Voor een HEIC-foto is er nog geen opgeschoonde kopie. [Zet de foto om naar JPEG](/info/convert/heic-to-jpg/). De locatie gaat niet mee, tenzij je **Keep location** aanvinkt.
:::

<!--i:eti-file-->
## Andere bestanden

Verify schoont JPEG-, PNG-, SVG- en PDF-bestanden op, en geluidsbestanden zoals MP3 en WAV. Open voor een Word-document [Voorbereiden op delen](/#/prepare) en kies welke eigenschappen weg moeten.

Vanaf de [opdrachtregel](/info/cli-files.html) is het één opdracht:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Verstuur je een document met namen in de tekst? [Maak de woorden zwart](/t/redact).
