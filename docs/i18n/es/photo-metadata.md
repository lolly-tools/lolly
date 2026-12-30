# Quitar la ubicación de una foto

Una foto puede contener el lugar donde se hizo, la hora y el modelo del teléfono. Mira qué contiene y guarda una copia limpia. Lolly lee la foto en tu dispositivo y no sube nada.

<!--i:eti-checklist-->
## Limpiar una foto

::: steps
- <!--i:eti-upload--> **[Abre Verify](/#/verify)** Suelta tu foto en la página.
- <!--i:eti-eye--> **Lee lo que contiene** **Metadatos incrustados** muestra la ubicación, el dispositivo y el autor.
- <!--i:eti-download--> **Pulsa Copia limpia** El archivo nuevo ya no lleva esos datos.
:::

::: note Una foto del iPhone
Una foto HEIC todavía no tiene copia limpia. [Conviértela a JPEG](/info/convert/heic-to-jpg/). La ubicación no pasa al nuevo archivo, salvo que marques **Keep location**.
:::

<!--i:eti-file-->
## Otros archivos

Verify limpia archivos JPEG, PNG, SVG y PDF, y archivos de sonido como MP3 y WAV. Para un documento de Word, abre [Preparar para compartir](/#/prepare) y elige qué propiedades quitar.

Desde la [línea de comandos](/info/cli-files.html), lo mismo se hace con un solo comando:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

¿Vas a enviar un documento con nombres en el texto? [Censura esas palabras](/t/redact).
