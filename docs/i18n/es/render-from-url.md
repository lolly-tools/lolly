# Dibujar una imagen desde una dirección web

Pon los ajustes de una herramienta en una dirección, y lolly.tools responde con un SVG o un PNG. Usa la dirección en un README o en una wiki. No necesitas cuenta ni clave.

Esta dirección crea la imagen de abajo:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## La dirección

| Parte | Ejemplo |
|---|---|
| La herramienta | `gradient`, `wordmark`, `qr-code` |
| El formato | `.svg` o `.png` |
| Sus ajustes | `?color1=fac044&color2=ef9275` |

Cada ajuste tiene el mismo nombre que en el enlace de la propia herramienta, y `&` los une. Abre una herramienta, cambia el aspecto y copia lo que va detrás de `?` en la barra de direcciones.

<!--i:eti-image-->
## En una página

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning La dirección es pública
Los registros del servidor guardan la dirección. No pongas en ella un nombre, un correo ni una contraseña.
:::

<!--i:eti-eye-->
## Qué herramientas funcionan

El servidor no tiene navegador, así que dibuja las herramientas que son un solo dibujo: QR Code, Wordmark, Gradient y Logo Wall. Gradient solo existe en SVG. Una herramienta que compone una página, como Design o Chart, necesita un navegador. Hay tres formas de dibujar esas:

- **Un enlace para compartir.** `https://lolly.tools/t/chart?…` abre la pieza en el navegador de quien la lee.
- **[La línea de comandos](/info/cli-rendering.html).** Un solo comando escribe el archivo.
- **[MCP](/info/mcp.html).** Un agente pide la imagen.

Para servir la dirección desde tu propio servidor, consulta [URL de renderizado por enlace directo](/info/mcp.html#hot-link-render-urls). Esa sección también tiene los límites y las reglas de caché.
