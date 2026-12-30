# Importar un diseño

Abre un archivo de Figma, Penpot, Illustrator, InDesign, Photoshop o Affinity en Lolly Design y edita su texto, sus formas y sus imágenes. El archivo se lee en tu dispositivo y no se sube nada.

::: steps
- <!--i:eti-lolly--> **Abre el importador** En [Lolly Design](/#/tool/design), abre el **menú de Lolly** y elige **Importar un diseño**.
- <!--i:eti-layers--> **Elige cómo** En **Importar como**, reemplaza el tablero, añade tableros o crea un vídeo.
- <!--i:eti-upload--> **Escoge el archivo** Cada capa se convierte en un cuadro que puedes editar.
- <!--i:eti-eye--> **Compara** Comprueba las fuentes y los colores con el original.
:::

![Lolly Design con un póster en el lienzo y el menú de Lolly en lo alto de la barra de herramientas](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Elegir cómo entra el archivo

| Importar como | Qué obtienes |
|---|---|
| **Reemplazar la mesa de trabajo** | Una página, del tamaño del archivo. Un PDF o una presentación con varias páginas pregunta cuál. |
| **Como tableros** | Cada página o diapositiva como un tablero |
| **Como escenas cronometradas** | Cada página como una escena en la línea de tiempo |

<!--i:eti-image-upload-->
## Qué se importa de cada app

| App | Archivo | Qué se importa |
|---|---|---|
| **Figma** | `.fig`, desde *File → Save local copy* | Capas editables, sin cuenta de Figma ni plugin |
| **Penpot** | `.penpot` o `.zip` | Tableros, capas, páginas y grupos. Un archivo `.penpot` también conserva sus [composiciones](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` guardado como *compatible con PDF*, o `.pdf` | Dibujos vectoriales, texto e imágenes |
| **InDesign** | `.idml`, o `.indd` e `.indt` como [vista previa](#indesign-files) | Todos los pliegos con sus márgenes |
| **Photoshop** | `.psd` o `.psb` | Texto, formas y trazados. Las [demás capas](#photoshop-files) se convierten en imágenes. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` o `.aftemplate` | [Tableros, formas, texto e imágenes](#affinity-files) |
| **PowerPoint** | `.pptx` | Una diapositiva o todas. [Adaptar una presentación a tu marca](/info/rebrand.html) cambia también el aspecto. |
| **AutoCAD y apps de CAD** | `.dxf` | [Líneas, curvas y texto](#dxf-drawings-and-floor-plans), en grupos |
| **Cualquier otra app de diseño** | `.svg` | Formas, texto e imágenes. En Figma, desmarca *Outline text* antes de exportar. |

::: details Archivos de Premiere, Final Cut y Bannerbear
- **Premiere** y Final Cut Pro 7: un archivo `.xml`, o un ZIP de Lolly con el XML y los medios. [Intercambio de XML de Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO y Final Cut Pro X**: un archivo `.edl`, `.otio` o `.fcpxml` (1.8 a 1.11). [Intercambio de EDL, OpenTimelineIO y FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: una plantilla de imagen V5 en `.json`. [Plantillas de Bannerbear](#bannerbear-templates)

Para los archivos de línea de tiempo, elige **Reemplazar la mesa de trabajo**. Los clips se abren en la línea de tiempo y el informe de importación enumera lo que no se aplicó. [Formatos](/info/formats.html#bringing-files-in) tiene todos los demás archivos que Lolly abre.
:::

¿No tienes un archivo a mano? Abre uno de estos diseños.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Qué pasa con las capas

- **El texto** sigue siendo texto, con su tamaño, peso, alineación y colores.
- **Los rectángulos, círculos y píldoras** siguen siendo formas, con su relleno, opacidad y rotación.
- **Las imágenes** van a **Mis imágenes**, en tu dispositivo.
- **Los dibujos complejos**, con degradados o fusiones, se convierten en una imagen que conserva su aspecto.

Compara el resultado con el original antes de compartirlo. El texto recortado, las fuentes que faltan y los colores CMYK pueden verse distintos.

<!--i:eti-palette-->
## Las fuentes y los colores de tu sistema de diseño

Una fuente que no tienes se cambia por una de tu sistema de diseño. Un aviso enumera cada cambio y tiene un botón **Añadir tipografías de marca**. Para conservar la fuente de tu empresa, añádela en la sala **Tipografía** de [Lolly Design System Setup](/info/brand-studio.html) antes de importar. Los colores importados se quedan como están hasta que eliges otros de tu paleta.

<!--i:eti-info-->
## Notas sobre cada app

::: details Composiciones de Penpot: conservadas o fijas
Un archivo `.penpot` conserva sus composiciones flex y de cuadrícula, los grupos anidados, las páginas con nombre, la opacidad y los modos de fusión. [Maquetación en Lolly Design](/info/design-layout.html) explica los controles. Un grupo con máscara, sombra o desenfoque se convierte en una imagen cuando se puede conservar su aspecto, y una combinación no compatible muestra un error.

La antigua exportación ZIP de Penpot tiene cada página como SVG, así que todas las capas tienen una posición fija. El mensaje posterior a la importación indica cuántas composiciones han quedado fijas. Un solo tablero exportado como SVG se importa igual, sin mensaje.
:::

::: details Archivos de InDesign
**La importación de `.indd` e `.indt` es una versión preliminar.** El espaciado, los estilos y los efectos pueden diferir de InDesign, y el informe de importación muestra los avisos. Cuando el resultado importa, exporta un archivo `.idml` desde InDesign (*File → Export → InDesign Markup*) e importa ese archivo.

Lolly convierte el archivo en tu dispositivo, sin InDesign. Se abren archivos de InDesign 2.0 y posteriores, de hasta 100 MB en la aplicación y 128 MB en un terminal. Puedes cancelar la conversión.

- **Se conserva:** estilos de párrafo y de carácter, elementos de las páginas maestras, tablas, listas, rellenos, trazos, esquinas redondeadas, opacidad y modos de fusión.
- **Se aproxima:** el texto justificado queda alineado a la izquierda. Un marco con varios tamaños o fuentes usa los más frecuentes. Un degradado usa su primer color. El texto que corre por varios marcos queda entero en el primero. Las celdas combinadas pierden los bordes interiores, y las esquinas de otras formas se dibujan redondeadas.
- **Dejado fuera:** espacio antes y después de los párrafos, sangrías, mayúsculas, versalitas, superíndice, subíndice, escala horizontal, inclinación, ceñido de texto, sombras, otros efectos, alineación vertical en un marco, estilos de tabla y objetos anclados al texto. El informe cuenta cada uno.
- **Falta una foto:** selecciona su nombre en el Navegador, elige **Establecer imagen** en el Inspector y sube el original.

En un terminal, `lolly adobe indd document.indd --output=document.idml` convierte un archivo y `lolly adobe idml document.indd` enumera todos los pliegos. El conversor se escribió a partir de archivos de ejemplo. [Origen y limitaciones](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Archivos de Photoshop
Lolly abre documentos RGB, en escala de grises, CMYK y Lab de 8, 16 y 32 bits, y los muestra en 8 bits. El texto, los efectos y los objetos inteligentes que Lolly no puede leer se convierten en imágenes o aproximaciones. No se ha verificado que coincida con Photoshop, así que compara el resultado.

En un terminal puedes inspeccionar un archivo, conservar una copia intacta o crear un documento de Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

El último comando escribe cada capa de imagen como PNG en `media`, para que `lolly package design.json --asset-dir=media` pueda crear un archivo `.lolly`. [Lolly Darkroom](/info/darkroom.html) también abre capas de Photoshop y GIMP para etalonarlas.
:::

::: details Archivos de Affinity
Los archivos de Affinity 1, 2 y 3 se abren en tu dispositivo, sin Affinity.

- **Se conserva:** mesas de trabajo (o páginas), grupos y sus nombres, opacidad, modos de fusión habituales, rectángulos, curvas con puntos editables, rellenos planos y degradados, trazos, sombras paralelas, estilos de texto, tablas e imágenes.
- **Se deja fuera o se aproxima:** bisel, desenfoque, resplandor y otros efectos, ajustes, filtros en vivo, máscaras, páginas maestras, trazos dentro o fuera de una curva y el perfil de color de las imágenes CMYK. El informe de importación enumera cada uno con su número.
- **El texto** se vuelve a componer, así que los saltos de línea pueden moverse. Una fuente que falta se cambia por la más parecida.

Affinity no publica su formato de archivo. El lector se escribió con ayuda de IA a partir de una descripción pública y no se ha comprobado en Affinity. Si no se pueden leer las capas, el archivo se abre como una sola imagen con una nota. Cuando el resultado importa, exporta un SVG o un PDF desde Affinity.

Un archivo puede tener hasta 96 MB, con 32 millones de píxeles descodificados. Las bibliotecas de recursos, los pinceles y los estilos no se abren. En un terminal, `lolly affinity file.afdesign` muestra los detalles, `--preview=preview.png` escribe la vista previa y `--output=design.json` escribe las capas. [Origen y procedencia](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Dibujos DXF y planos
Se abren archivos ASCII y binarios guardados desde AutoCAD R12 hasta 2018. Cada capa DXF se convierte en un grupo, y cada texto en un cuadro de texto. El dibujo se escala a unos 2400 píxeles en su lado largo. El informe de importación da la escala real como «un píxel son N mm». Un archivo sin unidades se lee en milímetros.

- **Se deja fuera y se cuenta en el informe:** referencias externas (XREF), presentaciones en espacio papel, ventanas gráficas, capas desactivadas o inutilizadas, sombreados, sólidos, directrices e imágenes. Abre una referencia externa como archivo propio.
- **Fuentes:** Lolly no puede dibujar fuentes SHX, así que ese texto usa la fuente por defecto.
- **Límites:** 32 MB, 2 millones de códigos de grupo, 250 000 entidades, 10 000 bloques y 2000 capas de Lolly Design. Los bloques se expanden hasta ocho niveles.

En un terminal, `lolly dxf plan.dxf` muestra el informe. `--output=plan.svg` escribe una vista previa, `--output=plan.json` escribe los cuadros y `--layers=WALLS,DOORS` conserva solo esas capas.
:::

::: details Plantillas de Bannerbear
Descarga el JSON de la plantilla V5, o deja que [`lw render-api inventory`](/info/work-move-from-render-api.html) guarde una copia de cada una. Abre el archivo aquí o ejecuta `lolly import template.json`.

- **Se conserva:** texto, rectángulos, círculos y marcos de imagen, con posición, tamaño, rotación y opacidad. Los nombres de las capas se convierten en ID, así que las solicitudes antiguas pueden usar los mismos nombres.
- **Se aproxima:** una forma SVG se convierte en un cuadro sencillo, listo para el dibujo.
- **Se enumera y se deja fuera:** las imágenes y las fuentes se enumeran y no se descargan. Se dejan fuera los códigos QR, los códigos de barras, las valoraciones, Lottie, las ondas de audio, los fondos animados, los grupos, las capas ocultas y las capas sin cuadro fijo.

Esta importación se creó a partir de la documentación pública de Bannerbear y no se ha probado con una cuenta real. Compara el resultado con la vista previa de la plantilla. Bannerbear V2 y Placid solo dan los nombres de los campos y una vista previa, así que rehaz esas plantillas a ojo.
:::

<!--i:eti-film-->
## Convertirlo en un vídeo

Elige **Como escenas cronometradas**, o suelta el archivo en la galería y escoge **Crear un vídeo a partir de sus fotogramas**. Cada marco, tablero o página se convierte en un clip, en orden. Recorta los clips, añade música o una voz en off y exporta en MP4, WebM, GIF o APNG. [El editor de secuencias](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Y después

- [Compartir un diseño con reglas](/info/create-a-tool.html): deja que otras personas cambien el texto y las imágenes.
- [Coreografiar](/info/animating.html#choreograph-one-click-a-whole-motion-arc): anima las capas de una página importada.
- [Crear muchas versiones](/info/batch.html#make-many-versions-of-one-design): un archivo terminado por cada fila de una hoja de cálculo.
- [Exportar un archivo](/info/exporting.html#word-opendocument-and-indesign): impresión, web e IDML para InDesign.
- [Tokens de diseño](/info/design-tokens.html): trae tus colores de Penpot o Tokens Studio.

<!--i:eti-shield-check-->
## Límites y seguridad

- Un archivo puede tener hasta 100 MB, y un documento de Lolly Design hasta 20 000 capas y 256 páginas.
- Un dibujo SVG se corta a los 2000 elementos. Lolly muestra un aviso y deja fuera el resto.
- Lolly quita los scripts, los controladores de eventos y los objetos ajenos de cada SVG, así que no se ejecuta ningún código del archivo.
