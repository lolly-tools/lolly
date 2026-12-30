# Creare un codice QR con il tuo logo

Crea un codice QR nei tuoi colori, con il tuo logo al centro. Il codice apre direttamente il tuo indirizzo e non scade mai. Non ti serve un account.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Crea il codice

1. Apri [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Sostituisci l'indirizzo in **URL** con il tuo, che inizia con `https://`.
3. Imposta **Module colour** e **Sfondo**. Usa un colore scuro su uno chiaro, così i telefoni riescono a leggere il codice.
4. In **Logo**, scegli il tuo logo in **Centre logo**.
5. In **Modules**, imposta **Error correction** su **High (30%)**. Il codice si legge anche con un logo sopra.

In **Modules**, **Quiet zone** è il margine vuoto intorno al codice. Lascia un margine di 4 o più. **Encodes**, in **Setup**, crea codici per una rete Wi-Fi, una scheda di contatto o un evento del calendario.

<!--i:eti-download-->
## Scarica il file

Premi **Esporta** e scegli un formato:

- <!--i:document--> **SVG o PDF** per la stampa, a qualsiasi dimensione.
- <!--i:photos--> **PNG** per uno schermo o un messaggio.

<!--i:eti-user-check-->
## Prova il codice

Inquadra il file con un telefono prima di condividere il codice. Per la stampa, prova una copia alla dimensione finale.

<!--i:eti-repeat-->
## Crea tanti codici

Metti un indirizzo in ogni riga di un foglio di calcolo e [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) crea un file per riga. Dalla [riga di comando](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Leggi un codice

Imposta **Modalità** su **Scan** per leggere un codice dalla fotocamera, da un'immagine o dal suo testo.
