# Rimuovi la posizione da una foto

Una foto può contenere il luogo dello scatto, l'ora e il modello del telefono. Guarda cosa c'è dentro, poi salva una copia pulita. Lolly legge la foto sul tuo dispositivo e non carica nulla.

<!--i:eti-checklist-->
## Pulisci una foto

::: steps
- <!--i:eti-upload--> **[Apri Verify](/#/verify)** Rilascia la foto sulla pagina.
- <!--i:eti-eye--> **Leggi cosa contiene** **Metadati incorporati** elenca la posizione, il dispositivo e l'autore.
- <!--i:eti-download--> **Premi Copia ripulita** Il nuovo file non contiene quei dati.
:::

::: note Una foto dell'iPhone
Per una foto HEIC non c'è ancora una copia ripulita. [Convertila in JPEG](/info/convert/heic-to-jpg/). La posizione non passa al nuovo file, a meno che non spunti **Keep location**.
:::

<!--i:eti-file-->
## Altri file

Verify pulisce file JPEG, PNG, SVG e PDF, e file audio come MP3 e WAV. Per un documento Word, apri [Prepara per la condivisione](/#/prepare) e scegli quali proprietà rimuovere.

Dalla [riga di comando](/info/cli-files.html), lo stesso lavoro è un solo comando:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Devi inviare un documento con dei nomi nel testo? [Oscura quelle parole](/t/redact).
