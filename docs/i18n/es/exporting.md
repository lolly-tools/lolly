# Exportar un archivo

Pulsa **Exportar**, elige un formato y pulsa **Descargar**. Lolly crea el archivo en tu dispositivo.

![Un póster con el mapa de calles de Brisbane en la combinación Beach y, junto a él, el panel de exportación abierto: nombre del archivo, formato, tamaño y un registro de la combinación de color](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exportar en cuatro pasos

::: steps
- <!--i:eti-upload--> **Pulsa Exportar** Es la mitad izquierda del botón doble **Exportar | Guardar**. En un teléfono es el botón **Exportar**.
- <!--i:eti-file--> **[Elige un formato](#pick-a-format)** El menú está junto al nombre del archivo.
- <!--i:eti-crop--> **[Define el tamaño](#size-and-print-units)** Usa píxeles para una pantalla y milímetros para imprimir.
- <!--i:eti-download--> **Pulsa Descargar** Después [busca el archivo](/info/find-your-work.html#find-a-file-you-downloaded) en tus descargas.
:::

Abre uno de estos y exporta una copia.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Elige un formato

| Para | Elige |
|---|---|
| Una pantalla, un mensaje o una diapositiva | **PNG** |
| Una página, o cualquier cosa que imprimas | **PDF** |
| Un logotipo que debe verse nítido a cualquier tamaño | **SVG** |

::: figure exporting-format-chooser
Formatos para cada tipo de uso.
:::

::: details Todos los formatos y para qué sirven
- **PNG**, **JPG**: una imagen para cualquier app. Los archivos JPG son más pequeños, y PNG no pierde calidad
- **WebP**, **AVIF**: una imagen más ligera para un sitio web
- **SVG**: un logotipo o un dibujo a cualquier tamaño. Un efecto que SVG no puede dibujar entra como imagen
- **EMF**: un dibujo para PowerPoint, Word o Google Drawings, con texto que puedes editar
- **EPS**, **EPS (CMYK)**: un dibujo para Illustrator o una imprenta
- **DXF**: líneas de corte para una cortadora láser, un plóter de vinilo o una máquina CNC
- **PDF**: una página que se imprime a su tamaño real
- **Print PDF**, **Print TIFF**: archivos CMYK para una imprenta
- **PowerPoint**, **Word**, **OpenDocument**: diapositivas y documentos que otras personas pueden editar
- **Penpot**, **InDesign IDML (static subset)**: una composición para abrir en Penpot o InDesign
- **MP4**, **WebM**: vídeo
- **GIF**, **APNG**, **WebP animado**: una imagen en movimiento sin sonido
- **SVG animado**: un dibujo en movimiento que se repite en bucle a cualquier tamaño (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: una línea de tiempo de Lolly Design para herramientas Lottie o Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: sonido sin imagen
- **SRT**, **VTT**: subtítulos para un reproductor de vídeo
- **TTML**, **SCC**: [subtítulos para televisión](#broadcast-captions)
- **HTML**: un correo, una firma de correo, una página web o una animación que se reproduce en un navegador
- **MD**, **TXT**: texto sin formato
- **ICS**, **VCF**: un evento de calendario o una tarjeta de contacto
- **CSV**, **JSON**: datos para volver a usarlos
- **SCORM (LMS)**: [un curso de formación](#scorm-course-packages)
- **ICO**: un favicon o un icono de aplicación en varios tamaños
- **ZIP**: varios archivos juntos, como un [correo con sus imágenes](/info/create/email.html)

[Todos los formatos que Lolly puede abrir y crear](/info/formats.html) tiene una tarjeta para cada uno.
:::

::: details Texto en otro idioma
Cuando una fuente de tu sistema de diseño tiene las letras, SVG y PDF las dibujan como contornos. Cuando ninguna las tiene, Lolly usa una [fuente de respaldo](/info/fallback-fonts.html), y el panel de exportación muestra cuál.

El texto que ninguna fuente cubre se convierte en una imagen en un PDF, EPS o WMF, y nadie puede seleccionar ni buscar esas palabras. En un SVG, las palabras siguen siendo texto vivo. El panel de exportación enumera las escrituras. Añade una fuente con esas letras para conservar las palabras como texto vectorial.
:::

::: details Una herramienta dentro de un diseño
Un cuadro de imagen de Lolly Design puede mostrar otra herramienta, como un gráfico. El gráfico sigue siendo vectorial en SVG y PDF, y pasa a píxeles en PNG, JPG y WebP. Los archivos HTML, Markdown y TXT dejan fuera la herramienta incrustada.
:::

### Transparencia

Marca **Fondo transparente** en el panel de exportación. PNG, WebP, AVIF, SVG, APNG y WebP animado conservan la transparencia, y GIF conserva un borde duro. JPG y PDF siempre tienen fondo.

<!--i:eti-crop-->
## Tamaño y unidades de impresión

Define la anchura, la altura y la unidad. En `mm`, `cm`, `in`, `pt` o `pc` también defines el **DPI**, que empieza en 300. Esto es una página A4:

![La fila de dimensiones configurada en 210 por 297 mm, con el campo DPI visible porque la unidad es física](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Para una imagen con más detalle, usa una anchura y una altura mayores o un DPI más alto.

::: details Qué hace cada formato con un tamaño de impresión
- **PDF:** una página exactamente de ese tamaño.
- **PNG, JPG, WebP y TIFF:** los píxeles de ese tamaño al DPI que definas, con la resolución registrada en el archivo.
- **SVG:** la unidad de impresión, con un viewBox en píxeles.

Una herramienta sin campos de tamaño exporta a su propio tamaño en píxeles.
:::

<!--i:eti-stamp-->
## Impresión

Una impresora de oficina necesita un **PDF**. Una imprenta necesita un **Print PDF**, que es CMYK. Marca **Marks & bleed** para añadir sangrado, marcas de corte y una barra de color, y define el sangrado en milímetros.

::: details Perfiles de imprenta, tinta negra y marcas
**Perfil** define el estándar de imprenta. El valor por defecto es **Coated FOGRA39**, y FOGRA51, SWOP y GRACoL están en el mismo menú. Un color del sistema de diseño con sus propios valores de tinta los conserva. Los demás colores se convierten con el perfil FOGRA39 de Lolly, o con tu propio perfil cuando eliges su fila **Embed**. FOGRA51, SWOP y GRACoL usan una conversión estándar.

Los grises y el negro se imprimen solo en la plancha negra, así que la letra pequeña sale limpia. El texto negro se sobreimprime en el color de debajo, así que un pequeño desajuste en la máquina no deja ningún borde blanco.

**Print TIFF** son píxeles CMYK para una imprenta que pide un TIFF. Print TIFF y **EPS (CMYK)** usan el mismo perfil de imprenta.

**Detalles del sello** imprime la fecha, la herramienta y tu nombre en el margen. Un nombre en letras que la fuente del margen no tiene, como las árabes o las chinas, se dibuja como imagen.
:::

::: details PDF de varias páginas y documentos de notas
Booklet y otras herramientas parecidas crean un PDF con portada, las páginas que necesite el contenido y contraportada, en A4, US Letter o A5. Estos archivos son RGB y no llevan marcas de corte ni sangrado. En Lolly Design, marca **Documento de notas** para obtener una página vertical por cada diapositiva con sus notas del orador.
:::

::: details Tintas planas como proceso
Un sistema de diseño puede dar a un color una tinta plana, como un color Pantone o HLC. El **Print PDF** imprime ese color en su propia plancha. En Lolly Demo, todos los colores tienen una tinta plana salvo Sugar, Daylight y Void.

Para un archivo de cuatro colores, marca **Imprimir tintas planas como proceso** en la tarjeta **Perfil**. Cada tinta plana se imprime entonces con cian, magenta, amarillo y negro, con los valores CMYK del sistema de diseño. Un color sin valores CMYK se convierte con el perfil de imprenta. La casilla está desactivada por defecto. Solo aparece con **Print PDF**, y solo cuando el sistema de diseño tiene una tinta plana.

Un acabado, como el estampado metálico, el relieve, el barniz selectivo o el troquel, conserva su propia plancha con la casilla marcada.

**Print TIFF** y **EPS (CMYK)** no tienen planchas de tinta plana, así que todas las tintas se imprimen en proceso. En esos archivos, un acabado se imprime como una forma negra, y la tarjeta **Antes de exportar** señala un error.

En un enlace, usa `_spots=process`. En la línea de comandos, usa `--spots=process`. [Más sobre _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Un acabado a partir del diseño
La tarjeta **Acabado** añade al **Print PDF** una plancha para estampado metálico, UV selectivo, relieve, bajorrelieve o tacto suave. Elige el acabado y después todo el diseño, sus zonas claras, sus zonas oscuras o un color. **Umbral** define la luminosidad en la que empieza la plancha, de 0 (negro) a 100 (blanco). Con un color, un umbral más alto incluye más colores parecidos.

El diseño se imprime sin cambios y la plancha se sobreimprime. Una imprenta que no pueda usar la plancha ve un negro sólido en su lugar. La plancha llega hasta el sangrado y deja fuera las partes transparentes del diseño. Cuando ninguna parte del diseño coincide, el archivo no tiene plancha de acabado.

La tarjeta empieza en **Ninguno**. Un sistema de diseño también puede marcar un color como acabado, y un archivo puede tener las dos cosas. La herramienta Finish Preview muestra un acabado sobre una imagen antes de que encargues la impresión.

En un enlace, usa `_finish=foil:dark:50`. [Salida lista para imprenta](/info/url-export.html#print-ready-output) tiene todas las opciones.
:::

::: details Comprobaciones antes y después de exportar
**Antes de exportar** es una tarjeta al pie del panel. Muestra el tamaño y el sangrado, la cobertura de tinta, el número de planchas y el número de páginas. Nunca bloquea una exportación. Lolly Design siempre muestra la tarjeta, con [sus propias comprobaciones](/info/design.html#before-you-export). Para las comprobaciones de impresión, activa **Preflight de impresión** en **Ajustes → Opciones adicionales**. Está desactivado por defecto, y un despliegue de Lolly Work puede activarlo para sus miembros.

**Después de exportar**, Lolly lee el archivo terminado y lo compara con lo que elegiste: formato, tamaño, duración, transparencia, CMYK, HDR, Content Credentials y contraseña. El panel enumera cada diferencia. La línea de comandos escribe la lista completa con [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [cuenta las planchas y comprueba un trabajo de impresión](/info/cli-automation.html#preflight-an-export-lolly-preflight) en un terminal.
:::

::: details Comprobaciones de accesibilidad de un PDF en la línea de comandos
Con un PDF, `--export-report` también enumera 32 comprobaciones de accesibilidad. El resultado es superada, fallida, no aplicable o pendiente de una persona. Seis comprobaciones siempre necesitan a una persona: el orden de lectura, el contraste de color, los destellos, los scripts, los límites de tiempo y los enlaces repetidos.

La lista no demuestra que un PDF cumpla PDF/UA ni que se pueda usar con tecnología de asistencia. Prueba el archivo con un lector de pantalla. Un archivo que necesita contraseña aparece como no comprobado. Para comprobar un PDF que has recibido, suelta el archivo en [Lolly Verify](/#/verify).
:::

::: details Coste a partir de una lista de tarifas
Una tarjeta de costes puede calcular el precio de un trabajo de impresión a partir de una **lista de tarifas**, un archivo JSON con los precios de tu imprenta. La aplicación no tiene un botón para cargarla. Viene del catálogo de un despliegue, o de una extensión opcional que activa quien aloja su propia instancia. Sin lista de tarifas no se muestra ningún precio. En la línea de comandos, usa `--rate-card=<file.json>`.

Cada línea es la tarifa de tu imprenta multiplicada por una cantidad que cuenta Lolly, como `4 plate × €35.00`. El total muestra quién emitió las tarifas y su fecha.

- Cuando una línea no tiene precio, **no hay total**.
- Cuando una cantidad es un máximo, el subtotal indica **hasta**.
- Cuando las tarifas caducan, solo ves las cantidades hasta que pulsas **Usar estas tarifas de todos modos**.
- Cuando abres un **enlace**, los precios quedan ocultos hasta que los pides en ese dispositivo.

La tarjeta no forma parte del archivo, y solo tu imprenta puede darte un presupuesto.
:::

<!--i:eti-pen-->
## Archivos que siguen siendo editables en otras aplicaciones

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda y otras herramientas exportan a PowerPoint, con una diapositiva por página. Un compañero puede editar el texto y las formas y sacar las imágenes.

![El panel de exportación con PowerPoint seleccionado: una diapositiva por página, con texto y formas que se mantienen editables](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Qué sigue siendo editable en PowerPoint
- **El texto** se convierte en cuadros de texto con la misma fuente, tamaño, color, peso y alineación.
- **Los logotipos y los iconos** son imágenes SVG. En PowerPoint, elige **Convertir en forma** para editar uno.
- **Las imágenes** van aparte, a resolución completa. Una imagen recortada conserva la parte oculta. Un filtro o una fusión pasa a formar parte de la imagen.
- **Los fondos, los bordes y los filetes** se convierten en formas. Los círculos, las elipses y las píldoras de Lolly Design siguen siendo formas.

La composición es aproximada. Un filtro o una máscara complejos se convierten en una imagen. Todas las diapositivas toman el tamaño de la primera página.

Para traer una presentación a Lolly, consulta [Adaptar una presentación a tu marca](/info/rebrand.html) o [Importar un diseño](/info/design-import.html).
:::

::: details Penpot
La mayoría de las herramientas que exportan SVG también exportan un archivo **Penpot** (`.penpot`). En Penpot, elige un proyecto y **Importar**. Si conectas Penpot con Lolly, **Enviar a Penpot** importa el archivo por ti.

- El texto, las formas, los trazados, los degradados y las imágenes siguen siendo editables.
- Un color o una fuente de tu sistema de diseño es un token vinculado. Cambia el token, y cambian todas las formas que lo usan.
- El diseño entero es un componente en el panel de recursos.
- Una ilustración compleja o un lienzo en directo se convierte en una imagen.

Cada marco de Lolly Design se convierte en un tablero. También van los colores, las tipografías y los tokens del sistema de diseño. Para traer de vuelta un token que has cambiado, importa el archivo en [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument e InDesign
**Lolly Doc Studio** exporta a **Word** (DOCX) y **OpenDocument** (ODT) con párrafos y títulos que puedes editar. El archivo de Word usa las fuentes y el color de texto del sistema de diseño, y el tamaño de página que elijas.

**Lolly Design** exporta **InDesign IDML (static subset)**: texto, rectángulos, óvalos e imágenes PNG o JPEG, con un pliego por cada tablero. En InDesign, revisa los enlaces de las imágenes, las fuentes y los saltos de línea. Los efectos, la animación, los textos encadenados y las formas no compatibles detienen la exportación, y un informe los enumera. Para un arte final, envía un PDF.
:::

::: details Líneas de tiempo: dotLottie y Premiere
A partir de una línea de tiempo de Lolly Design, **dotLottie** crea una animación que puedes editar en herramientas Lottie. [Animaciones Lottie](/info/sequence-editor.html#lottie-animations) enumera lo que conserva el archivo. **Premiere XML + media** empaqueta los clips y sus medios originales para Premiere. Consulta [Intercambio de XML de Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (paquetes de cursos)
Activa **Formación y cursos** en **Ajustes → Opciones adicionales**. Después elige **Exportar curso** en una herramienta, o en Proyectos para una carpeta o una selección. En Lolly Design, elige **SCORM (LMS)** y pulsa **Descargar**.

1. Comprueba el contenido y el orden.
2. Para cada origen, elige páginas fijas, vídeo, audio o una descarga, y añade el texto de las lecciones y las descripciones.
3. Mira la vista previa del curso.
4. Elige Website, SCORM 1.2, SCORM 2004 4th Edition o un destino xAPI experimental, y descarga el ZIP.

Quien hace el curso debe confirmar cada lección obligatoria y elegir Finish. El paquete no necesita una cuenta de Lolly. Pon un ZIP de tipo Website en un alojamiento web, o importa un ZIP de LMS sin cambiarlo, y pruébalo allí antes de compartir el curso. [Crear un curso](/info/training-creators.html) tiene la guía completa.
:::

### DXF (archivos de corte)

Las cortadoras láser, los plóteres de vinilo y las máquinas CNC leen DXF. Un diseño de Street Map son todo trazos, así que cada calle se convierte en un trazado de corte.

::: showcase
![Un renderizado de París en Street Map con tinta sobre crema - solo líneas, así que cada trazo se conserva al pasar a una cortadora](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

París en siete trazados de corte.
:::

::: details Qué deja fuera un archivo DXF
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map y Wordmark exportan DXF en el formato AutoCAD R12, con contornos en milímetros. El texto se convierte en contornos. Cada color pasa al más parecido del índice de colores de AutoCAD, que muchas veces define la operación de la cortadora.

Una foto o una zona con filtro no tienen trazado de corte, así que la exportación las deja fuera y te avisa. Usa SVG o PDF para conservar las imágenes. El texto que ninguna fuente cubre, ni siquiera una [fuente de respaldo](/info/fallback-fonts.html), detiene la exportación con un mensaje que cita el texto.
:::

<!--i:eti-film-->
## Movimiento y sonido

### Vídeo

Elige **MP4** o **WebM** y define la **Duración**. **Empezar después de** espera un momento antes de grabar, para que las fuentes y las animaciones se asienten.

![Los ajustes de tiempo de una exportación animada: Start after, Duration, Motion blur con su Shutter angle y Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Para una presentación, abre el menú Presentar en Lolly Design y elige **Exportar diapositivas como vídeo**.

::: details Calidad, códecs, subtítulos y música
- **Calidad** tiene Archivo más pequeño, Equilibrado y Mejor calidad. **Avanzado** tiene **Códec**, **Velocidad de fotogramas**, **Modo de tasa** y **Codificador**.
- **Desenfoque de movimiento** (Desactivado, Calidad borrador, Estándar o Alto) difumina los movimientos rápidos y hace más lenta la exportación. **Ángulo de obturación** define cuánto.
- **Grabar en directo** graba la vista previa de tu pantalla en tiempo real, si el navegador lo permite.
- **Subtítulos** añade una **Pista incrustada**, o archivos **Independientes .vtt + .srt** junto al vídeo.
- **Audio track** añade música que se repite o se detiene con el clip, con fundidos y un nivel. **Duck to** baja la música mientras el clip tiene sonido.
- **Las diapositivas** duran cada una su propio tiempo, o la **Duración** cuando no lo tienen. La transición entre diapositivas se reproduce como un fundido.

Cuando un navegador no puede crear MP4 o WebM, un enlace que pide uno te da el otro. Cuando una grabación larga pierde fotogramas o duración, el panel de exportación muestra el cambio. En un enlace, usa `vq`, `codec`, `fps`, `seconds` y `wait` ([Parámetros de URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Una animación que se reproduce en un navegador
**HTML**, desde un documento de Lolly Design con tiempos o desde Snippet, es un solo archivo con controles de reproducción, de posición y de sonido. Las fuentes, las imágenes y el sonido van dentro, y el archivo se reproduce sin conexión. Una película con escenas también tiene un menú. Una secuencia con un clip de vídeo, Lottie o 3D todavía no se puede exportar como HTML, así que exporta un vídeo.
:::

::: details Imágenes fijas de una composición con tiempos
Una imagen fija de una línea de tiempo de [Sequence](/info/sequence-editor.html) es el fotograma del cabezal de reproducción. Mueve el cabezal al momento que quieres y exporta.

Para obtener varias imágenes fijas, pon un número en **Fotogramas**, junto al tamaño, hasta 64. Lolly divide la secuencia en partes iguales y toma el centro de cada una.

::: figure exporting-contact-sheet
Cuatro fotogramas de una misma secuencia.
:::

PNG, JPG, WebP y SVG llegan en un ZIP: `<name>-01.png`, `-02.png` y así sucesivamente. PDF tiene una página por cada imagen fija. En un enlace, usa [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Subtítulos para televisión
Captions también exporta **TTML** y **SCC**, con las mismas palabras y los mismos tiempos que los archivos SRT y VTT.

- **TTML** es el perfil de texto IMSC1.1 con una sola región abajo en el centro. No tiene color, fuente ni posición para cada subtítulo.
- **SCC** tiene subtítulos CEA-608 pop-on en el canal 1, a 29,97 fotogramas por segundo con código de tiempo drop-frame. Cada subtítulo salta de línea a las 32 columnas y tiene 15 filas como máximo. Un carácter ajeno a los conjuntos CEA-608 detiene la exportación, y el mensaje muestra el carácter. Un subtítulo que no se puede cargar a tiempo empieza unos fotogramas tarde.

Lolly no escribe subtítulos roll-up ni paint-on. SCC no se ha comprobado en una herramienta de emisión ni en un descodificador físico, así que prueba antes un archivo en tu propio sistema.
:::

### Imágenes animadas

**GIF** se reproduce en todas partes y va bien para chats y correos, pero tiene pocos colores. **APNG** y **WebP animado** tienen todo el color y transparencia. Ninguno tiene sonido.

### Audio

Lolly Audiogram graba tu voz, o toma un clip que añades, y guarda **MP3**, **WAV**, **M4A** u **Opus**. Recortar un WAV sin comprimir, con el volumen sin cambios y sin fundidos, conserva las muestras originales.

<!--i:eti-copy-->
## Muchos archivos a la vez

| Tienes | Usa |
|---|---|
| Una tabla con una fila por cada archivo | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) crea un ZIP con los archivos terminados |
| Trabajo guardado en Proyectos | **Renderizar selección** o **Carpeta de renderizado** |
| Un mismo cambio para varios diseños | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) los abre uno junto a otro |

::: details Herramientas con varias páginas
Booklet, Print Sheet, Lolly Doc Studio y Lolly Markdown Slides exportan PNG, JPG, WebP y SVG como un archivo por página, en un ZIP. Print Sheet conserva el pliego completo y sus marcas de corte al DPI que definas. Battlecards, en la carpeta de código abierto `community`, convierte cada fila de una tabla en una página de un mismo PDF.
:::

<!--i:eti-palette-->
## Color y HDR

Los archivos para pantalla usan sRGB y los de impresión usan CMYK. La tarjeta **HDR** hace más brillantes los colores de tu marca y el texto blanco en una pantalla HDR, y las zonas oscuras siguen oscuras. La tarjeta está desactivada por defecto.

::: details HDR (colores brillantes)
La tarjeta aparece con PNG, JPG, AVIF, TIFF, MP4 y WebM. Tiene cuatro controles deslizantes: **Blanco** (el punto más brillante, de 400 a 2000 nits), **Reach** (hasta qué tonos llega el brillo), **Dark lift** (`0` mantiene oscuros los tonos oscuros) y **Enfoque** (la riqueza del color).

El brillo se ve en Vista Previa, Vista rápida y Safari en dispositivos Apple, o en Chrome con un monitor HDR. En una pantalla SDR el archivo se ve normal.

::: warning Muchas plataformas eliminan el HDR
Una plataforma que guarda una copia nueva de lo que subes puede dejar la imagen oscura o deslavada. Usa HDR donde controles la pantalla o el sitio.
:::

En un enlace, usa `hdr=1`, o `hdr=1600-60-0-50` para Blanco, Reach, Dark lift y Enfoque. En la [línea de comandos](/info/cli.html), `--hdr=1` funciona con PNG y JPG. Para conservar los originales HDR mientras editas, consulta [Edición de color amplio y HDR](/info/hdr-editing.html). [Más sobre hdr](/info/url-parameters.html#more-on-hdr) enumera lo que contiene cada archivo.
:::

::: details Perfiles de color
- **PNG y JPG:** sRGB, con un perfil incrustado.
- **TIFF:** sRGB sin comprimir.
- **Print PDF:** CMYK, con el estándar de imprenta en su intención de salida.
- **Print TIFF:** píxeles CMYK, con el estándar de imprenta en los metadatos y sin perfil incrustado.
- **SVG:** sRGB.
- **EMF y EPS:** RGB del dispositivo. **EPS (CMYK)** es CMYK del dispositivo.
- **DXF:** el índice de colores de AutoCAD.

Los dos formatos TIFF necesitan un ordenador, porque el navegador de un teléfono no puede mostrarlos.

SVG, EPS y DXF convierten el texto en contornos. EMF conserva un texto que Office y Google Slides pueden editar, salvo que marques **Fuentes de contorno**. En un PDF vectorial, el texto en contornos se puede seguir buscando y copiando. En un enlace, elige con [`_text`](/info/url-parameters.html#the-file). [El color en el motor](/info/colour-engine.html) explica cómo trabaja Lolly con el color.
:::

::: details PDF/X-4 y tu propio perfil de imprenta
Para un Print PDF que cumpla PDF/X-4, carga tu propio perfil CMYK y elige su fila **Embed** en la tarjeta **Perfil**. El perfil FOGRA39 que viene incluido convierte los colores pero no se incrusta, porque es una versión más reciente de la que acepta PDF/X-4. Una imagen RGB que no se haya podido convertir, **Detalles del sello** o una contraseña **Fuerte** también impiden declarar PDF/X-4. [Cuándo un Print PDF declara PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) tiene los detalles.
:::

<!--i:eti-badge-check-->
## Qué se registra en el archivo

Lolly añade registros de cómo se hizo el archivo. Abre **Declaraciones de contenido** en el panel de exportación para verlos y desmarca los que no quieras.

::: figure exporting-what-travels
Cada registro, su valor por defecto y su parámetro de enlace.
:::

::: details Elegir una licencia para tu trabajo
**Licencia** empieza en *Ninguna (todos los derechos reservados)*. Puedes elegir CC0 1.0, la Public Domain Mark 1.0 o una licencia Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND o BY-NC-ND). El nombre de la licencia y un enlace a ella van en los metadatos del archivo y en su Content Credential. Lolly no comprueba las condiciones ni las hace cumplir. La elección se guarda con el documento. En un enlace, usa `licence=`. La herramienta Claim tiene su propio campo de licencia.
:::

::: details Procedencia y marca de agua
**Metadatos.** Cuando el formato tiene esos campos, el archivo contiene el programa, el origen, el nombre de la herramienta y tu línea de crédito. No se sube nada.

**Sello DRAFT.** Una herramienta experimental imprime un sello visible. Desmarca **Include DRAFT stamp** para dejarlo fuera.

**Lolly Imprint.** Esta marca de agua invisible está activada por defecto en PNG, JPG, JPEG XL, WebP, AVIF, TIFF y BMP, y en las imágenes que Lolly dibuja en un archivo PDF o PowerPoint. Nunca se añade a una imagen tuya. Resiste la recompresión, así que [Lolly Verify](/#/verify) puede reconocer una copia. Es un indicio y no demuestra de dónde viene una imagen. No contiene datos personales. Desmarca **Lolly Imprint**, o usa `imprint=0`. No se ha medido si resiste en un AVIF recodificado. [Cómo funciona Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Credencial duradera.** Esta segunda marca de agua usa el formato TrustMark, que otras herramientas pueden leer. Está desactivada por defecto, porque descarga un modelo una vez y hace más lenta cada exportación. Funciona con PNG, JPG, WebP, AVIF y TIFF en la aplicación web. En un enlace, usa `durable=1`.
:::

::: details El registro del sistema de diseño
El archivo registra el sistema de diseño, su versión publicada y la [combinación de color](/info/colourways.html), por ejemplo *Registra: Acme · Combinación de color: Beach*. La tarjeta **Sistema de diseño** de **Declaraciones de contenido** muestra las palabras exactas antes de exportar, y Lolly Design las enumera en *Incrustado en las exportaciones*. Desmarca la tarjeta para dejar fuera el registro. El nombre de un sistema de diseño puede ser el de un cliente, así que lee antes esas palabras.

La descripción también tiene la combinación de color: *«Made with https://lolly.tools : Chart (Beach colourway)»*. La elección entre claro y oscuro no se registra.

[Lolly Verify](/#/verify) muestra el registro como **Sistema de diseño**. *Recrear con estos ajustes* vuelve a abrir la herramienta con la misma versión y la misma combinación de color. Si este dispositivo no tiene ese sistema de diseño, la herramienta se abre con el que tengas activo.

Estas exportaciones dejan fuera el registro: Lolly Batch, una carpeta exportada desde Proyectos y una colección 3D, y en la aplicación de terminal un lote CSV, una exportación de Proyectos y la vista que lo renderiza todo. Exporta un archivo desde la herramienta para registrar el sistema de diseño.

En un enlace, usa `_madewith=0` para dejar fuera el registro. En la línea de comandos, usa `--no-madewith`. Con el servidor MCP, usa `madeWith: false`.
:::

::: details Skills de marca, páginas de marca y empresas socias en el registro
**Skills de marca.** Cuando un agente enumera los [skills de marca](/info/brand-skills.html) que ha seguido, el registro tiene cada uno con su revisión, por ejemplo *Guiado por: acme-brand 1.0*. Lolly no comprueba la pieza con un skill. La lista solo viene del argumento `brandSkills` del [servidor MCP](/info/mcp.html), así que una pieza hecha en la aplicación no tiene ninguna. El texto de un skill interno nunca se registra. Un PDF o JPEG del servidor MCP conserva la lista solo en su Content Credential, así que pasa `c2pa` para esos archivos.

**Página de marca.** Quien publica un sistema de diseño puede añadir al registro la dirección de su [página de marca](/info/brand-page.html#lead-back-from-your-files). El ajuste está desactivado por defecto, y un sistema de diseño copiado o importado llega con él desactivado. Un sistema de diseño gestionado conserva la dirección que puso quien lo gestiona.

**Empresa socia.** Una pieza de un programa de socios de Lolly Work registra la empresa, el programa y la revisión de los datos de la empresa, por ejemplo *Socio: Northwind IT (Resellers, EMEA)*, y la revisión de su kit para socios. No registra ninguna persona, datos de contacto, dirección ni moneda. Consulta [El registro del socio en los archivos](/info/manage/partner-programmes.html#the-partner-record-in-files).

Desmarca la tarjeta **Sistema de diseño** para dejar todo esto fuera.
:::

::: details Dónde guarda cada formato el registro del sistema de diseño
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` y `brandPage` en la aserción `tools.lolly.export`.
- **PNG, JPEG, WebP y JXL:** los mismos valores como propiedades `lolly:` en el paquete XMP, en el espacio de nombres `https://lolly.tools/ns/export/1.0/`.
- **SVG:** las mismas propiedades `lolly:` en el bloque `<metadata>`.
- **PDF:** palabras clave, como *Design system: Acme* y *Colourway: Beach*.

HTML, Markdown y CSS guardan el registro solo en su Content Credential. CSV, JSON, los archivos de calendario, EPS, EMF, DXF y BMP no pueden guardar un registro, así que la tarjeta no aparece. Un PNG que la línea de comandos dibuja sin navegador guarda el registro solo en su Content Credential.
:::

::: details Content Credentials (C2PA)
Una Content Credential es un registro [C2PA](https://c2pa.org) firmado de qué creó el archivo y cuándo. Un cambio posterior en el archivo se muestra como un registro roto. La tarjeta **C2PA** está marcada en casi todas las herramientas. Desmárcala, o usa `c2pa=off` en un enlace, para dejar fuera la credencial. Un SVG pierde entonces también la de cualquier imagen que contenga. Lolly firma en tu dispositivo, y la clave nunca sale de él.

**Formatos.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus y FLAC, y cada uno de ellos dentro de un ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, los formatos de Office y los demás formatos de texto y de datos no pueden llevar ninguna. Solo Lolly Verify puede leer la credencial en archivos WebM, OGG y Opus. Los demás lectores necesitan que un SVGZ se descomprima antes.

**Qué registra una credencial**

- La herramienta, la aplicación y la hora, y qué renderizador dibujó una página de Lolly Design.
- El [sistema de diseño y la combinación de color](#the-design-system-record).
- Tus ajustes. Las opciones de menú, los números, los interruptores y los colores se registran tal como son. Los títulos, los nombres, las notas, los enlaces y las fechas que escribes se registran solo como huellas digitales, así que nadie puede leer las palabras en el archivo.
- Tu nombre y tu correo como autor, solo si **Usar mis datos para crear** está activado en **Ajustes → Preferencias → Tus datos**.
- Las imágenes de la página que tienen su propia credencial, y cualquier origen de IA registrado en ellas. En Darkroom, Filter y Lolly Asset Export, la imagen se registra como el original.
- Las [obras con crédito](#source-credits), como los emoji, y los [temas guardados](/info/generated-music.html#what-a-track-records) en una exportación de vídeo o de audio. El autor de un tema solo se registra si **Usar mis datos para crear** está activado.
- En un clip cortado de [una grabación](/info/batch.html#start-from-a-recording): el nombre del archivo y la huella digital de la grabación, y el inicio y el final del corte. Las palabras, los hablantes y la carpeta quedan fuera.
- [Una aprobación](/info/work-approvals.html#review-an-exported-file) de Lolly Work, si se registró: su ID, la fecha y la huella digital del archivo revisado. No tiene nombres, correos ni comentarios.
- En un archivo creado a partir de una [intención](/info/visual-intent.html#what-goes-in-the-file): la finalidad, la herramienta y el idioma. La petición es una huella digital, salvo que la persona o el agente que lanza el renderizado pida registrar las palabras.

**Qué ven los demás.** Las apps de Adobe, `c2patool` y contentcredentials.org/verify pueden leer la credencial. Muestran a quien firma como *no verificado*, porque la clave se creó en tu dispositivo. Para firmar con una [identidad verificada](/info/content-credentials-identity.html), inscríbete en **Ajustes → Preferencias → Content Credentials**.

Para comprobar un archivo, suéltalo en [Lolly Verify](/#/verify) o ejecuta `lolly validate <file>`. Un PDF con contraseña no puede llevar una credencial. Las utilidades que cambian un archivo tuyo no añaden ninguna.
:::

::: details Créditos de la fuente
Cuando un diseño usa la obra de otra persona, como un conjunto de emoji, la credencial registra la obra, su autor, la licencia y lo que ha cambiado. La fila **Créditos de la fuente** de **Declaraciones de contenido** muestra lo que pide cada fuente antes de que descargues. Después de la descarga, Lolly lee el archivo para confirmar los créditos. Cuando una licencia te deja elegir, una tarjeta muestra las opciones. Lolly nunca bloquea la descarga. En una herramienta dibujada como un solo SVG, los emoji vienen de tu dispositivo y no llevan crédito. [Derechos creativos y créditos](/info/creative-rights.html) enumera las licencias.
:::

<!--i:eti-lock-->
## Protección con contraseña

Para un PDF o un ZIP, abre **Contraseña** en **Declaraciones de contenido** y escribe una contraseña. Para un archivo confidencial, elige **Strong: Encrypted AES-256**. **Weak: Simple Password** solo evita que alguien lo abra por casualidad.

::: details Qué protege cada bloqueo
- **PDF débil:** RC4 de 40 bits, para un PDF RGB sin marcas de impresión ni sangrado. La contraseña debe ser ASCII sin más, y solo cuentan los 32 primeros caracteres.
- **PDF fuerte:** AES-256 (PDF 2.0), para cualquier PDF, incluidos los Print PDF y los PDF de un ZIP de Batch. Un Print PDF conserva su CMYK, sus marcas y su intención de salida, pero no puede declarar PDF/X-4.
- **ZIP:** una exportación ZIP, una carpeta de Proyectos o un lote. La contraseña bloquea todos los archivos de dentro, con ZipCrypto (débil) o AES-256 (fuerte). Un PDF que vaya dentro también se bloquea con AES-256.

Una contraseña vacía significa que no hay bloqueo. Lolly nunca escribe en un enlace una contraseña que has tecleado. Un enlace con `?password=` funciona una vez, y Lolly quita la contraseña de la dirección ([más sobre password](/info/url-parameters.html#more-on-password)).

Para poner una contraseña a un enlace compartido, consulta [Compartir un enlace](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Copiar, compartir o enviar

- <!--i:photos--> **Copiar** pone el archivo en el portapapeles. Si un navegador no puede copiar imágenes, Lolly descarga el archivo.
- <!--i:folder--> **Keep editable** guarda el diseño en Proyectos, para que puedas cambiarlo más adelante.
- <!--i:link--> **Compartir** crea [un enlace o un archivo .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Enviar a** pone el archivo en un servicio que has conectado, como Google Drive.
- <!--i:layers--> **More ways to save and reuse** tiene **Save to Projects folder…**, **Save output to Assets** y **Make many versions**.

::: details Enlaces de Google Drive, Nextcloud, S3, Dropbox y OneDrive
Después de enviar un archivo, **Crear un enlace para compartir** crea un enlace en ese servicio sin volver a subirlo. **Compartir a través de tu nube**, en el diálogo para compartir, envía un archivo `.lolly` y crea su enlace a la vez. El panel muestra quién puede abrir el enlace y cuándo caduca.

Para dejar de compartir, abre **Enlaces que has compartido** en el diálogo para compartir. Un enlace de Nextcloud puede tener una contraseña y una fecha de caducidad. Un enlace de S3 dura de 1 a 7 días, y no puedes detenerlo antes. Lolly no guarda en ningún servidor una copia del archivo ni tu inicio de sesión. [Privacidad](/info/privacy.html#every-network-request-the-app-can-make) enumera lo que recibe cada servicio.
:::

::: details Aprobaciones y entrega con Lolly Work (opcional)
Una [organización que usa Lolly Work](/info/organisation.html) puede elegir los formatos y los ajustes que ven sus miembros. Cuando un archivo necesita aprobación, **Solicitar aprobación** sustituye a **Descargar**.

Lolly Work también puede entregar un archivo en destinos S3, WebDAV y HTTP, con pasos de aprobación, comprobantes y un registro de auditoría. Esa entrega envía el archivo al servicio de la organización. Una descarga normal se queda en tu dispositivo. Quienes gestionan una instancia pueden leer la [guía de entrega](/info/work-delivery.html) y [Batch y automatización de la CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Identificadores de formato para enlaces y la CLI
En un enlace, usa `format=png`. En la [línea de comandos](/info/cli.html), usa `--export=png`. [Enlaces que hacen algo al abrirse](/info/url-export.html#every-format-value) enumera todos los valores. La línea de comandos también acepta `svgz`, `wmf`, `bmp`, `aac`, `ogg` y `flac`, y los formatos de paquete `rpm` y `tar.gz` ponen el archivo en un paquete de Linux.
:::
