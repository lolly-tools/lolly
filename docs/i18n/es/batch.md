# Lolly Batch y Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** crea muchas versiones de un diseño, por ejemplo un póster para cada ciudad. **Lolly Multi-edit** hace un mismo cambio, por ejemplo una fecha nueva, en varios diseños guardados.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Crea muchas versiones de un diseño

::: steps
- <!--i:eti-image--> **Elige un diseño.** En el panel de exportación de una herramienta, pulsa **Make many versions**, o abre [Lolly Batch](/#/batch) y elige una plantilla.
- <!--i:eti-table--> **Rellena las filas.** Escribe, pega celdas de una hoja de cálculo o pulsa **Importar CSV**.
- <!--i:eti-eye--> **Mira una fila.** Pulsa el ojo que hay junto a su plantilla.
- <!--i:eti-download--> **Pulsa Renderizar.** Todas las filas se descargan en un solo `.zip`.
:::

![Una hoja de Batch con cuatro certificados, un nombre en cada fila](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Para una campaña en varios canales, tamaños e idiomas, usa [Content Matrix y Campaign Factory](/info/content-factory.html).

::: details Rellenar filas desde Excel, Google Sheets o Airtable
- **Pega** un bloque de celdas, o importa un archivo `.csv` o `.xlsx`. La importación añade filas o sustituye el lote.
- **Conecta una hoja** con **Más acciones** y después **Connect sheet**, para Google Sheets, Airtable o un libro de cálculo.
- **Columnas**, debajo de la cuadrícula, muestra más campos. El botón **Relleno** de una columna rellena toda la columna, y **Token de diseño** vincula ahí un color o un tamaño a un token ([Vincular muchos documentos a la vez](/info/token-workflows.html#link-many-documents-at-once)).
- Si pegas en una celda con ajustes de exportación, Lolly pregunta qué campo rellena cada columna.
:::

::: details Definir nombres de archivo, formatos y tamaños
**Ajustes de exportación**, junto a **Renderizar**, tiene el nombre del archivo ZIP, el formato por defecto, las unidades y el DPI. Ahí también puedes exportar las filas como CSV o enviarlas a un pliego de impresión.

Abre **Columnas** para dar a cada fila su propia anchura, altura, unidad y DPI. Una fila con su propio formato, tamaño o nombre de archivo no usa los valores por defecto.
:::

::: details Seleccionar filas y celdas
- **Filas.** Marca una fila, o haz clic con Shift en una segunda casilla para un intervalo. La casilla de arriba selecciona la página, y **Select all *N* rows** añade las demás páginas. Después usa **Apply to selected**, **Editar entrada**, **Duplicar**, **Quitar**, **Exportar CSV seleccionado** o **Imprimir las filas seleccionadas**. **Deshacer quitar** recupera las últimas filas.
- **Celdas.** Arrastra, haz clic con Shift o usa Shift y las flechas. **Copiar celdas** (Ctrl+C o Comando+C) las copia para una hoja de cálculo. Un solo valor pegado rellena todas las celdas seleccionadas.
- **Teclas.** Intro edita una celda. Shift+Espacio selecciona su fila. Ctrl+A o Comando+A selecciona todas las celdas de todas las páginas, o todas las filas desde una casilla. Escape borra la selección.
:::

::: details Guardar un lote o abrir una carpeta como filas
**Sesiones** guarda todas las filas de la cuadrícula como un lote en Proyectos. **Folders…**, en el mismo menú, abre una carpeta de Proyectos con una fila por cada pieza guardada.
:::

::: details Volver a usar los mismos ajustes
Después de una descarga, **Make another**, en el panel de exportación, tiene dos opciones. **Same settings with a different file** conserva los ajustes de salida. **A different use for this piece** abre el diseño en Batch para cambiar su tamaño o su formato.

Para guardar una configuración en Batch, selecciona filas y abre **Más acciones → Saved setups**, o pulsa **Alt+Shift+R**. Una configuración contiene la versión de la plantilla, el formato, el tamaño, la unidad, el DPI y los ajustes que marcas, sin el contenido. **Pin** mantiene hasta diez configuraciones junto a las diez más recientes.

**Apply to selected** muestra los nombres de archivo, los tamaños y unas muestras antes de renderizar. Si una fila falla, **Reintentar** vuelve a renderizar la original. Para usar una corrección, edita la fila y elige **Review corrected row**.
:::

::: details Batch o Carpeta de renderizado
Para volver a renderizar piezas guardadas sin una cuadrícula, selecciónalas en Proyectos y elige **Renderizar selección**, o elige **Carpeta de renderizado** ([Encontrar algo que guardaste](/info/find-your-work.html#find-something-you-saved)).
:::

### Empezar con una grabación

Convierte una charla o una entrevista en tarjetas con citas y audiogramas.

1. Elige **Más acciones**, después **Start from a recording**, y escoge un archivo de audio o de vídeo.
2. Pulsa **Reproducir** en cada fragmento y marca los que quieras conservar.
3. Elige **Quotes**, **Audiograms** o las dos opciones, y después **Añadir**. Cada fragmento se convierte en una fila.

Revisa los nombres y los números, porque el reconocimiento de voz puede entenderlos mal.

::: details Tamaño del archivo, modelo de voz y Content Credentials
Lolly busca los fragmentos en tu dispositivo. La primera vez se descarga el modelo de voz. Funcionan los archivos de hasta 250 MB. Las flechas de un fragmento mueven su inicio y su final palabra a palabra.

Una fila de Quote deja en blanco el nombre de quien habla para que lo rellenes. Una fila de Audiogram tiene subtítulos y se renderiza como MP4, y su clip de sonido se guarda en tus recursos.

Mientras **Content Credentials** está marcado, cada clip y cada audiograma [registran la grabación de la que vienen](/info/exporting.html#content-credentials-c2pa). En un terminal, usa [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourways y temas por fila

Da a cada fila su propia combinación de color, o claro y oscuro, en la columna `_themes` del CSV. Por ejemplo, `{"":"dark","colourway":"beach"}`. La cuadrícula todavía no tiene un control para esto. Una fila creada a partir de una pieza guardada conserva las opciones con las que se guardó.

::: details Celdas vacías, errores y el terminal
Una celda vacía o `{}` usa los valores por defecto del sistema de diseño. Una celda que Lolly no puede leer aparece como problema, y su fila usa los valores por defecto.

En un terminal, `lolly batch rows.csv --document=card.json` lee la misma columna.

- Una columna `theme` toma un nombre, como `beach` o `dark`. Un nombre que el sistema de diseño no tiene detiene el lote antes de escribir ningún archivo.
- `--theme=<name>` o `--_themes=<json>` se aplica a todas las filas. La celda propia de una fila tiene prioridad.
- `--export=<format>` o `--format=<format>` define el formato de todas las filas. La celda `format` propia de una fila tiene prioridad.
- `--themes` no funciona con un lote, porque escribe un archivo por cada tema.
:::

### Un idioma para cada fila

Una herramienta con textos propios, como Certificate, puede tener una columna `language` con un código como `de`, `ja` o `ar`. Los textos y la fecha salen entonces en ese idioma. El árabe y el urdu se leen de derecha a izquierda. Una celda vacía usa el idioma de la aplicación, y un idioma sin traducción sale en inglés.

### Traducir filas

1. Marca las filas y pulsa **Translate**.
2. Escoge los idiomas. Cada fila recibe una copia por idioma.
3. Abre **Exceptions**. Corrige un borrador en la hoja o pulsa **Accept**.

Chrome y Edge, en un ordenador, escriben los borradores en tu dispositivo, y tu texto no se envía a ningún sitio. En otros navegadores, las copias conservan el texto original para que lo traduzca una persona.

::: details Qué se traduce y cómo trabajar con un traductor
La primera vez que usas un idioma, el navegador lo descarga.

Los enlaces, los `{{placeholders}}`, los nombres en los campos de nombre de una fila y los nombres de la sala **Redacción** de tu sistema de diseño se quedan como están. Las tablas dentro de una fila y las capas de Design sin un campo con nombre conservan el texto original.

**Exceptions** enumera los borradores que nadie ha aceptado, los números que han cambiado y el texto cortado o muy pequeño. No detecta el texto que tapa otra cosa, así que mira también la vista previa.

Para trabajar con un traductor, vuelve a pulsar **Translate** y elige **Exportar**. El traductor rellena la columna de traducción del CSV, e **Importar** pone el texto en las filas correspondientes.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Edita varios diseños guardados juntos

1. En **Proyectos**, selecciona de dos a ocho diseños guardados y elige **Editar juntos**. En Batch, selecciona filas y elige **Edit side by side**.
2. Cambia un campo en **Compartidos**. Todos los diseños con ese campo cambian.
3. Haz clic en una tarjeta para cambiar solo ese diseño.
4. Pulsa **Guardar todo**, o **Descargar todo** para obtener un solo `.zip`.

Cada tarjeta conserva su propia combinación de color y su propio aspecto claro u oscuro.

::: details Campos compartidos, diseños sueltos y teclado
- **Compartidos** tiene los campos que dos o más diseños tienen en común. Dos diseños de la misma herramienta comparten todos los campos.
- Cada diseño tiene su propia tarjeta plegada con sus demás campos, su formato, su tamaño y **Descargar**.
- Haz clic en un texto, un precio o un logotipo de un diseño para ir a su campo. **Alt+clic** va al mismo campo en **Compartidos**.
- **Alt+flecha arriba** y **Alt+flecha abajo** van al mismo campo en el diseño anterior o siguiente.
- **Filtrar campos…** reduce todas las tarjetas a la vez. **Acciones de entrada**, en **Compartidos**, vincula un token de diseño en todos los diseños.
- **Página** recorre los diseños con varias páginas. **Play / Pause** y la línea de tiempo reproducen todos los vídeos a la vez.
:::

::: details Límites
- Lolly Multi-edit abre hasta ocho diseños. Para más, elige **Editar como hoja** en Proyectos y ábrelos como filas en Batch.
- Un enlace `#/multi` solo funciona en tu propio dispositivo. No puedes compartirlo.
- Las carpetas no se abren en Multi-edit. La barra de búsqueda no abarca Multi-edit.
:::

<!--i:eti-map-pin-->
## Por dónde seguir

- [Exportar un archivo](/info/exporting.html)
- [Plantillas](/info/templates.html)
- [Encontrar y recuperar tu trabajo](/info/find-your-work.html)
