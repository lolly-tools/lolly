# Empezar

Abre una pieza terminada, cambia el texto y exporta la tuya. No necesitas una cuenta.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Más ejemplos](/info/examples.html) · [Crea tu primer archivo, paso a paso](/info/make-something.html) · [¿Qué es Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Añade tu marca

lolly.tools se abre con [Lolly Demo](/info/lolly-demo.html), un sistema de diseño de ejemplo. Configura el tuyo y todas las herramientas usarán tus colores, tus fuentes y tu logotipo.

![La sala Colours de Lolly Design System Setup en un design system nuevo: un chip en vivo, un campo y toda la primera decisión](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Abre [Lolly Design System Setup](/#/start) y empieza con lo que tengas:

- <!--i:palette--> **Un color.** Elige tu color principal. Lolly crea una paleta a partir de él, con un aspecto claro y otro oscuro.
- <!--i:upload--> **Un archivo de tokens.** **Añadir desde…** acepta un archivo de tokens de Penpot o Tokens Studio, un SVG o un paquete `LollyBrand`.
- <!--i:pentool--> **Un diseño terminado.** En Lolly Design, elige **Importar un diseño** y abre un [archivo de Figma, Penpot, Illustrator, InDesign o PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Un manual de marca.** [Del manual de marca al sistema de diseño](/info/onboard-a-brand.html) cubre una identidad completa.

Puedes quedarte en un solo color. [Lolly Design System Setup](/info/brand-studio.html) explica cada sala.

::: details Ver, cambiar y compartir un sistema de diseño
- **Mira el activo** en **Ajustes → Sistema de diseño**.
- **Cambia** en **Ajustes → Preferencias → Sistemas de diseño**. Una organización puede tener varios. [Arquitecturas de marca](/info/brand-architectures.html) compara las opciones.
- **Comparte** un sistema de diseño como archivo `LollyBrand`. Un compañero lo importa y tiene los mismos colores, fuentes y reglas.
- **Un sistema de diseño gestionado** viene de tu organización y lleva un candado. Haz una copia para editarlo.

![La pestaña Sistema de diseño en Ajustes: el sistema de diseño activo como portada y páginas](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Para desarrolladores: crear un paquete de marca desde la línea de comandos
`ingest:brand` lee un `tokens.json`, una carpeta de conjuntos de tokens con `$metadata.json` o un archivo `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registra la marca como perfil y genera su catálogo. Ejecuta el comando con `LOLLY_PROFILE=acme` para usar el nuevo paquete. Consulta [Configuración](/info/configuration.html) y [Tokens de diseño](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Incorpora lo que ya tienes

- <!--i:pentool--> **Los diseños** se abren en Lolly Design con el texto y las capas editables. [Importar un diseño](/info/design-import.html) enumera cada formato.
- <!--i:document--> **Las presentaciones.** Suelta un archivo de PowerPoint y usa sus diapositivas, o [pasa toda la presentación a tu sistema de diseño](/info/rebrand.html).
- <!--i:layers--> **Los datos.** Pega una tabla o suelta un archivo CSV para rellenar un gráfico, un programa o una serie de entradas.

Tus archivos se leen en tu dispositivo. Un sitio web también puede [abrir un archivo en Lolly desde un enlace](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Crear en cantidad, compartir y automatizar

Un póster y cuatro filas en una hoja de cálculo:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Crea uno por cada fila** en [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Comparte un enlace** que abre la misma pieza en otra pantalla, o [decide qué partes pueden cambiar los demás](/info/create-a-tool.html).
- <!--i:download--> **Exporta** para impresión, pantalla o vídeo. [Exportar un archivo](/info/exporting.html) cubre los tamaños y los formatos.
- <!--i:cpu--> **Automatiza** con [un asistente de IA](/info/collaborating-with-agents.html), [la línea de comandos](/info/cli.html) o [MCP](/info/mcp.html).
