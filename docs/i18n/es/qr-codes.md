# Crear un código QR con tu logotipo

Crea un código QR con tus colores y tu logotipo en el centro. El código abre tu dirección directamente y nunca caduca. No necesitas una cuenta.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Crea el código

1. Abre [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Sustituye la dirección de **URL** por la tuya, empezando por `https://`.
3. Define **Module colour** y **Fondo**. Usa un color oscuro sobre uno claro para que los teléfonos puedan leer el código.
4. En **Logotipo**, elige tu logotipo en **Centre logo**.
5. En **Modules**, pon **Error correction** en **High (30%)**. El código se sigue leyendo con un logotipo encima.

En **Modules**, **Quiet zone** es el margen vacío alrededor del código. Deja un margen de 4 o más. **Encodes**, en **Setup**, crea códigos para una red Wi-Fi, una tarjeta de contacto o un evento de calendario.

<!--i:eti-download-->
## Descarga el archivo

Pulsa **Exportar** y elige un formato:

- <!--i:document--> **SVG o PDF** para imprimir a cualquier tamaño.
- <!--i:photos--> **PNG** para una pantalla o un mensaje.

<!--i:eti-user-check-->
## Prueba el código

Escanea el archivo con un teléfono antes de compartir el código. Para imprimir, prueba una copia a su tamaño final.

<!--i:eti-repeat-->
## Crea muchos códigos

Pon una dirección en cada fila de una hoja de cálculo y [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) crea un archivo por fila. Desde la [línea de comandos](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Lee un código

Pon **Modo** en **Scan** para leer un código desde tu cámara, una imagen o su texto.
