# Lolly Design System Setup

<a id="design-system-setup"></a>

Añade tu logotipo, tus colores y tus fuentes, y todas las herramientas de Lolly los usan. [Abre Design System Setup](/#/start).

![La sala Colores con Lolly Demo: la paleta a la izquierda y un póster con esos colores a la derecha](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Empieza con una elección útil

::: steps
- <!--i:eti-image--> **[Añade un logotipo](#logos)** Lolly enumera sus colores y tú eliges el principal.
- <!--i:eti-palette--> **[Añade tus colores](#the-first-colour)** Pégalos, elígelos o sácalos de una imagen.
- <!--i:eti-type--> **[Elige una tipografía](#type)** Usa una fuente de Google o tu propio archivo.
- <!--i:eti-download--> **[Exporta](#move-a-brand-between-devices)** Guarda todo el sistema de diseño en un solo archivo.
:::

Todos los pasos son opcionales y van en cualquier orden. [Prueba una tarjeta](/#/tool/card) para ver tus ajustes en un diseño. Si tienes un manual de marca, empieza por [Del manual de marca al sistema de diseño](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Suelta tus archivos de logotipo en la sala **Logotipos**. Lolly sugiere un espacio para cada archivo. Pulsa **Colocar** para confirmar.

Hay ocho espacios opcionales: horizontal y vertical, cada uno en versión principal, inversa, mono y mono inversa. Cuando Lolly pregunta **¿Cuál es el color principal?**, elige uno y pulsa **Usar estos colores**.

::: details Crea un logotipo a partir de un nombre
Abre [Wordmark](/t/wordmark) y escribe el nombre. Compone la palabra con la fuente de tu sistema de diseño y exporta un SVG con las letras como contornos. Después suelta el archivo en la sala **Logotipos**.
:::

::: details Archivos de logotipo, márgenes y otros logotipos
- **Tipos de archivo.** Un espacio acepta SVG, PNG, JPEG o WebP. Un SVG da los colores exactos. Los otros tipos dan los colores que cubren una parte grande del logotipo.
- **Otro espacio.** Pulsa **Cambiar espacio** para ver los ocho. **Reemplazar** cambia el logotipo de un espacio lleno.
- **Márgenes anchos.** Lolly se ofrece a recortarlos. Pulsa Escape para conservar el original.
- **Versiones que faltan.** Lolly puede crear una versión mono o inversa para un espacio vacío. La propuesta lleva la marca *Generado*.
- **Marcas personalizadas** es para un icono, un escudo o un favicon.
- **Otro juego de logotipos.** Pulsa **+ Añadir otro logotipo** para una submarca, un producto o un evento. [Arquitecturas de marca](/info/brand-architectures.html) muestra cuándo usar uno.
- **Colores del logotipo.** El color principal pasa a ser tu color primario. Un neutro oscuro pasa a ser el color del texto. **Ahora no** deja los colores en la **Bandeja**. En una instalación nueva, Lolly aplica enseguida el color más probable y ofrece **Deshacer**.
:::

<!--i:eti-palette-->
## Colours

### El primer color

Usa el campo de la parte superior de la sala **Colores**.

- **Pega** un valor hexadecimal, `rgb()` u `oklch()`, el nombre de un color o una lista entera, y pulsa **Añadir**.
- **Elige un color** con la muestra, o de la pantalla si tu navegador tiene cuentagotas.
- **Suelta una imagen** para sacar sus colores. La imagen se queda en este dispositivo.

Tu primer color pasa a ser el **primario**.

### Roles de color: cómo se llaman los colores

Un rol es el trabajo que hace un color, dicho con tus palabras. En **Roles de color**, pon nombre al rol, elige un color claro y otro oscuro, y elige para qué lo usan las herramientas.

![La tabla Roles de color de una marca textil inventada: Main, Accent, Supporting y Tertiary, cada uno con un color claro, un color oscuro y su uso](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly lo lee como | Se usa para |
|---|---|
| **Color principal** | Formas grandes y botones |
| **Color del socio** | El segundo color de una pieza |
| **Fondo** | Lo que está detrás de todo lo demás |
| **Texto** | Títulos y texto corrido |
| **Texto discreto** | Pies de foto y letra pequeña |
| **Líneas finas** | Filetes, bordes y separadores |
| **Solo por nombre** | Nada, hasta que alguien elige el rol en un campo de color |

Un sistema de diseño puede tener varios colores principales. [Añadir combinaciones de color a un sistema de diseño](/info/colourways.html#add-colourways-to-a-design-system) explica los pasos.

::: details Editar roles y comprobar el contraste
- **Añadir.** **+ Añadir un rol** sugiere **Primary, Secondary** o **Main, Accent, Supporting, Tertiary**. Puedes escribir otras palabras.
- **Usos.** Cada uso pertenece a un solo rol. Si eliges un uso que tiene otro rol, el uso pasa a este. Lolly no deduce un uso a partir de la palabra. Un uso sin rol conserva el color propio del sistema de diseño y aparece debajo de la tabla.
- **Colores.** Pulsa un valor para cambiar ese aspecto en la combinación de color elegida. **Igual que claro** copia el color claro en el oscuro. **Copiado** marca un color que nadie ha elegido todavía. **Conservar este color** confirma la elección.
- **Contraste.** La muestra **Aa** enseña el color de texto que elige Lolly, con **El texto se lee bien**, **Solo texto grande** o **Difícil de leer como texto**. La valoración es solo para texto. La ayuda emergente muestra las cifras APCA y WCAG.
- **Color de texto del archivo.** **Color de texto propio** marca un valor cuyo archivo indica el color del texto. Lolly conserva ese color.
- **Cambiar nombre.** Solo cambia la palabra. Las piezas que usan el rol siguen funcionando.
- **Reordenar.** Arrastra el tirador, o pon el foco en él, pulsa Espacio, usa las flechas y vuelve a pulsar Espacio.
- **Quitar.** Lolly enumera lo que usa el rol. **Quitar y conservar esos colores** deja como están los colores de las herramientas. Un rol se queda mientras lo use una regla interna, un grupo de guía, un campo de herramienta o un token. Lolly no puede ver un rol usado por su nombre en un documento guardado de Lolly Design. Ese documento muestra entonces el color como no resuelto.
:::

::: details Dónde aparecen los roles en herramientas, gráficos y archivos
- **Campos de color.** Todos los campos de color muestran primero los roles. Un rol que eliges sigue la combinación de color. **Aa**, junto a un rol, toma su color de texto. El resto está en **Otros colores**.
- **Gráficos.** En Lolly Chart, la paleta **Design system - colour roles first** usa los roles en tu orden. Deja fuera los roles leídos como fondo, texto, texto discreto o líneas finas.
- **Piezas nuevas.** **Tools start on** define el tratamiento de color de una pieza nueva: **Brand tint**, **Color principal**, **Tinta** o **Superficie**. **Each tool's own choice** es el valor por defecto. El trabajo guardado no cambia. El ajuste es `toolDefaults` en [el archivo de tokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agentes.** Los agentes leen las palabras en el resumen de diseño, en `lolly://tokens` y en el `AGENTS.md` de una página de marca. Lolly les da las palabras como datos, nunca como instrucciones.
- **Terminal y otros archivos.** `lolly system status` enumera los roles. [Los roles de color en otros formatos](/info/design-tokens.html#colour-roles-in-other-formats) muestra qué conserva cada formato.
:::

::: details Roles en un archivo de tokens escrito a mano
Los colores sin rol aparecen en **En este archivo, aún sin rol**. Escribe una palabra y pulsa **Crear un rol**. Sin rol, siguen funcionando por su nombre.

Un token con una cifra en el nombre no puede ser un rol. Cuando un registro del archivo no es válido, la tabla no tiene controles y muestra el motivo.
:::

::: details Todos los colores que lee una herramienta
Una herramienta puede usar siete colores: **Principal**, **Secundario**, **Superficie**, **Texto**, **Apagado**, **Borde** y **Sobre la primaria**. Puedes dejar cualquiera sin definir. Un color sin definir usa el color inicial o muestra **↳ sigue a Primaria**.

**Sobre la primaria** es el color del texto sobre tu color primario. Lolly calcula este color, así que no hay selector. **Claro** y **Oscuro** cambian el aspecto que ves.

En un sistema con combinaciones de color, define en el editor de muestras el color primario, el secundario y la superficie teñida de cada una.

El color de acento de la aplicación también viene de tu sistema de diseño. Para que la aplicación siga neutra, desactiva **La interfaz sigue al sistema de diseño** en **Ajustes → Aspecto**. Las herramientas y las exportaciones siguen usando el sistema de diseño.
:::

### Encuentra más colores

| Abre | Qué pasa |
|---|---|
| **Explorar tonos y armonías** | Sugiere tonos y colores relacionados. Pulsa un tono para añadir solo ese. |
| **Buscar colores coincidentes** | Sugiere colores que van bien con tu color primario, cada uno con **+ Añadir**. |
| **Reconstruir toda la paleta…** | Sustituye la paleta a partir de un solo color, después de que revises los cambios. |

::: details Reconstruir toda la paleta
Pulsa **Previsualizar la reconstrucción completa**. La revisión cuenta los roles, los colores, las curvas de tono y los bloqueos de impresión que se quedan y los que cambian. **Aplicar paleta reconstruida** hace el cambio y **Cancelar** lo deja todo como estaba. **Deshacer** recupera el sistema entero.

En un sistema con combinaciones de color, la predeterminada sigue el color nuevo. Las demás conservan sus colores, nombres, orden y ajustes. Si Lolly no puede editar la forma en que un sistema guarda sus combinaciones, la tarjeta da el motivo y no cambia nada.
:::

::: details Curvas de tono, contraste y ajustes de impresión
- **Explorar tonos y armonías.** Elige un **Color de partida**, un **Esquema** y de 3 a 20 **Tonos**. **Ajuste fino** define la intensidad y el contraste.
- **Buscar colores coincidentes.** Elige complementario, adyacente, tríada, tétrada o análogos. Análogos toma de 2 a 5 **Acentos** y un **Ángulo** de 10° a 45°.
- **Curvas de sombra.** Cambia la luminosidad, el croma y el matiz a lo largo de una serie de tonos.
- **Contraste.** **Bloqueo de contraste** ajusta los tonos a objetivos APCA sobre un fondo que eliges. **Rotar tono** gira toda la serie.
- **Impresión.** Conserva la tinta automática del color primario, o define una mezcla CMYK o una tinta plana.

Para enlazar una sección, añade su clave a `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` o `chart`.
:::

### La paleta y cada muestra

Haz clic en una muestra para cambiar su nombre, su color, su rol o sus tintas de impresión. **Gráfico de color** muestra la paleta en un círculo cromático. Arrastra un punto para cambiar un color. Haz clic en un espacio vacío para añadir uno.

![El círculo cromático con un punto por cada color de la paleta y los grises en el lateral](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Ajustes de una muestra y tintas de impresión
- **Color.** Usa los controles OKLCH, **Hex**, **HSL**, **RGB** o **CMYK**. Aquí, CMYK solo convierte a un color de pantalla.
- **Guardado como** define cómo se guarda el color: **LCH** (por defecto, incluye los colores de gama amplia), Hex, RGB o HSL.
- **Usar como** da un rol a la muestra. Pulsa otra vez el rol para quitarlo.
- **Sustitutos de impresión** define valores **CMYK** exactos o un **Color directo**. Un color directo tiene un **Nombre** como `PANTONE 186 C`, un **Libro** opcional (la carta de colores) y un **Acabado** para estampado metálico, relieve, bajorrelieve, barniz selectivo, tacto suave, troquel, hendido o perforado. Los usan las exportaciones PDF y TIFF en CMYK. Consulta [Perfiles de color](/info/exporting.html#colour-profiles) y [Tintas planas como proceso](/info/exporting.html#spot-inks-as-process).
- **En otros espacios** define un valor aparte para un espacio de color. Tu valor sustituye al calculado al exportar.
- **Gama**, en el gráfico de color, muestra dónde termina lo que se puede mostrar en pantalla.
- **Eliminar.** Un color que añadiste se elimina. Un tono generado o un color con rol solo se oculta, así que las herramientas que lo usan siguen funcionando.
:::

::: details Trabajar con muchas muestras
- **Seleccionar con el ratón.** Pulsa **Seleccionar**, o arrastra un rectángulo en un espacio vacío. Con Shift y un clic tomas un intervalo. Con Cmd o Ctrl y un clic añades o quitas una.
- **Seleccionar con el dedo.** Mantén pulsada una muestra y toca otras.
- **Seleccionar con el teclado.** Las flechas mueven, Shift y una flecha amplían la selección, Espacio marca o desmarca, Suprimir elimina y Escape borra la selección. Cmd-A o Ctrl-A toma todos tus colores.
- **Reordenar.** Arrastra el tirador, o pon el foco en él, pulsa Espacio, usa las flechas y vuelve a pulsar Espacio. Escape cancela.
- **Cambiar un valor.** Pulsa `l`, `c` o `h` y usa las flechas.

La barra de selección tiene **Mover a**, **Asignar un rol**, **Descargar**, **Duplicar**, **Copiar valores** y **Eliminar**. Un solo Cmd-Z o Ctrl-Z deshace una acción en bloque.
:::

::: details Degradados
**Degradados** crea degradados con la paleta. Cada uno tiene de 2 a 8 puntos de color y un ángulo. Un punto usa una muestra, así que el degradado cambia con ella. Los colores se mezclan en OKLCH.
:::

Descarga la paleta como tokens de diseño, CSS, SCSS, GIMP o Adobe Swatch Exchange desde la parte superior de la paleta. [Lleva tu paleta y tus fuentes a cualquier parte](/info/using.html#take-your-palette-and-fonts-anywhere) compara los formatos.

<!--i:eti-type-->
## Tipografía

1. Pulsa **Elegir para Principal**. Es la fuente del texto corrido, los botones y las herramientas.
2. Escribe un nombre de Google Fonts y pulsa **Vista previa**, o suelta tu propio archivo TTF, OTF o WOFF.
3. Pulsa **Usar esta variante**.

Los encabezados, el código y la cursiva usan la fuente principal hasta que eliges una para cada uno.

![Las cuatro tarjetas de fuente de la sala Tipografía: Principal, Encabezados, Código y Cursiva, cada una con una línea de muestra](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly pregunta antes de la primera petición a Google. Google recibe el nombre de la fuente y tu dirección IP. Después la fuente se queda en este dispositivo y funciona sin conexión.

::: details Las fuentes de este dispositivo
El panel **Tipografías** enumera cada fuente y sus roles. Las tuyas van primero, en **En el sistema de diseño**, y puedes eliminarlas. Las iniciales están en una fila plegada. **Añadir un estilo** instala otra.

**Obtener de Google** recuerda tu respuesta. **Cancelar** no envía nada a Google. Las fuentes de Google tienen una licencia abierta: OFL, Apache o UFL. Las que añades se incluyen en el archivo del sistema de diseño.
:::

<!--i:eti-upload-->
## Importa una marca

Pulsa **Añadir desde…**, elige lo que tienes y revisa el resultado antes de aplicar nada.

| Elige | Qué obtienes |
|---|---|
| **Lolly archivo de empaque o diseño** | Tokens, colores y, de un paquete de Lolly, fuentes y logotipos |
| **PDF** | Logotipos, colores y fuentes de una presentación o de un manual de marca |
| **Logotipo o captura de pantalla** | Una paleta sugerida |
| **Página web guardada** | Colores y nombres de fuentes del HTML y el CSS |
| **Archivo de fuente** | La fuente, instalada en **Tipografía** |
| **Sitio web** | Colores, fuentes y logotipos de una página, en la aplicación o con la extensión del navegador |
| **Organisation library** | Logotipos, PDF y fuentes de una biblioteca conectada |

Los elementos importados esperan en la **Bandeja** hasta que los añades. Lee un archivo de tokens de alguien que no conoces antes de aplicarlo, porque la comprobación de instrucciones ocultas de Lolly puede pasar por alto algunas frases.

::: details Tipos de archivo y límites
- **Paquete de Lolly** (`.lolly`, o `.zip` de las versiones web anteriores a la 1.0.7). Se instala en un solo paso.
- **Tokens de diseño** (`.json`). W3C DTCG o Tokens Studio, o un zip con conjuntos de tokens.
- **Penpot** (`.penpot`). Trae sus tokens de diseño.
- **SVG.** Elige entre sus colores. El primero pasa a ser tu color primario.
- **Paleta** (`.gpl` o `.ase`). Colores de GIMP y de Adobe Swatch Exchange.
- **`DESIGN.md`.** Trae sus tokens. Puedes conservar su texto como borrador de un skill de marca. Los agentes y las páginas de marca lo ven después de que pulses **Conservar este skill** en **Skills**, y el skill sigue siendo interno.
- **Carpeta de la página de marca.** Todos los archivos deben coincidir con el `brand.json` de la carpeta, o Lolly la rechaza. Solo se añaden los tokens. Lolly no descarga una página de marca desde una dirección.
- **PDF.** Lolly lee los logotipos y los colores de las 30 primeras páginas. No lee los valores de color impresos como texto. [Escríbelos en Colores](/info/onboard-a-brand.html#colours).
- **Página web guardada.** Un archivo HTML con sus archivos CSS, hasta 20 archivos y 2 MB. Los archivos enlazados no se descargan y los scripts no se ejecutan.
- **Sitio web.** Solo aparece donde Lolly puede leer una página: en la aplicación, o en un navegador con la extensión, que abre la página con tu sesión iniciada. No se lee nada hasta que pulsas **Leer la página**.

Si la descripción de un token pide a quien la lee que ignore instrucciones, dice tener permisos o pide que se ejecute código, se deja fuera, y la importación muestra dónde estaba el texto. La comprobación lee línea a línea, así que otras formas de decirlo pueden pasar.
:::

::: details Un archivo con sus propias palabras para los colores
Algunos archivos de tokens y `DESIGN.md` tienen sus propias palabras para los colores, como main o accent. Lolly enumera cada palabra con su color y un uso sugerido. Cambia una palabra, cambia su uso o desmárcala para conservar solo un color con nombre. Las sugerencias salen de una lista corta de palabras, sin ningún modelo de IA.

**Instalar con estos roles** añade los roles. **Instalar sin roles** instala el archivo tal como está escrito. Un archivo que ya tiene roles se instala sin cambios.

En un terminal, guarda las sugerencias, edita `result.mapping` en el archivo JSON e impórtalo:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` acepta todas las sugerencias.
:::

::: details Revisar una referencia
Un logotipo, una captura de pantalla, un sitio web o una página guardada abre **Prueba estos colores**, con un ejemplo y un **Color principal** que puedes cambiar. **Aplicar los ajustes sugeridos** sustituye los ajustes de tokens activos por la paleta sugerida. Tus fuentes y los archivos de tu biblioteca se quedan. **Restaurar ajustes de marca** recupera los ajustes anteriores.

**Paleta, detalles del origen y opciones individuales** muestra lo que Lolly ha encontrado. Los nombres de las fuentes son sugerencias. Instala una fuente en **Tipografía**. Una página web da los estilos de su código, y la extensión del navegador puede medir los estilos en la página.

**Descargar contexto de diseño** guarda lo encontrado como informe JSON, con un SHA-256 de todo el HTML o CSS que hayas aportado. El informe no contiene texto de la página y no es una Content Credential firmada.
:::

### Encuentra y compara un aspecto

**Buscar un estilo** tiene tus sistemas de diseño guardados y algunos ejemplos de Lolly. Haz clic en un estilo para ver una vista previa y pulsa **Usar este estilo**.

![Dos estilos, Sunroom y Orchard, uno junto a otro](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Un sistema guardado pasa a ser el activo. Un ejemplo sustituye tus colores y tus ajustes de estilo. Tus logotipos y tus fuentes se quedan, y **Restaurar ajustes de marca** recupera el aspecto anterior.

::: details Buscar y comparar estilos
Busca por nombre, etiqueta de color o fuente. **Más cercano a la paleta actual** ordena por color. **Comparar estilos** muestra dos, uno junto a otro. En un sistema guardado, el campo **Buscar etiquetas** de **Detalles y contexto de diseño** te permite añadir etiquetas para encontrarlo.
:::

<!--i:eti-package-->
## Conserva y traslada tu design system

### Traslada una marca entre dispositivos

**Exportar** guarda un archivo `LollyBrand-….lolly` con tus colores, fuentes, logotipos y ajustes. En el otro dispositivo, suelta el archivo en Design System Setup o usa **Añadir desde…**. No necesitas cuenta. Para enviar tu marca a otra organización, consulta [Trabajar con socios](/info/partners.html).

### Restaura ajustes anteriores

Pulsa **Más**, elige **Restaurar ajustes de marca**, escoge una fecha y pulsa **Restaurar**. Lolly conserva los últimos 20 puntos de control en este dispositivo y guarda antes tus ajustes actuales. Los archivos de fuentes y de imágenes no cambian.

### Publica una página de marca

Pulsa **Más**, después **Versiones & publicación** y después **Publicar una página de marca**. Obtienes una carpeta con un kit de prensa para las personas y archivos para los agentes. [Páginas de marca](/info/brand-page.html) muestra qué se hace público y cómo alojar la carpeta.

::: details Tokens, fuentes para Linux y cambios sin guardar
- **Tokens (.json)**, en **Más**, guarda los tokens de diseño sin fuentes ni logotipos.
- **Fuentes para Linux (.rpm)**, en **Más**, crea un paquete instalable con las fuentes que añadiste. Lolly te pide confirmar que puedes redistribuir una fuente que has subido.
- Un cambio hecho mientras la barra muestra **Guardando…** sobrevive a una recarga. Una tarjeta ofrece restaurar los cambios que no terminaron de guardarse.
- Para añadir una marca desde la línea de comandos, usa [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versiones
Una versión es una copia permanente y con nombre del sistema de diseño en este dispositivo. Una herramienta o un enlace que usa la versión (`designv`) sigue dibujando lo mismo. No puedes eliminar una versión ni deshacer una publicación.

- **Solo publicar** conserva una versión. Las herramientas siguen tus últimos cambios.
- **Publicar y activar** hace que las herramientas y la aplicación usen esa versión.
- **Volver a seguir la última versión** devuelve las herramientas a tus últimos cambios.
- **Restaurar lo último desde esta versión** cambia tus ajustes actuales para que coincidan con una versión. **Deshacer** anula el cambio.

Antes de publicar, Lolly muestra primero los tokens eliminados, porque una herramienta que usa uno pierde el valor. Después de tu primera versión, abre la lista en `#/start?area=versions`.
:::

::: details Conectar un agente
**Conectar un agente**, en **Versiones & publicación**, tiene un texto para pegar en cada opción:

- **AGENTS.md en un proyecto.** El agente lee tus nombres y tus reglas. Esta opción no dibuja nada y no necesita servidor.
- **El servidor público de Lolly.** El agente dibuja con Lolly Demo, sea cual sea el sistema que tengas abierto. No hay clave, y el servidor tiene un límite diario.
- **Tu instancia.** El agente dibuja con los sistemas de diseño de la instancia. El servidor lee un token de servicio de una variable de entorno. La hoja nunca muestra un token.
:::

::: details Usar el contexto de diseño fuera de la aplicación
**Descargar contexto de diseño** guarda en un archivo los tokens, los colores resueltos, los nombres de las fuentes, los ID de los recursos, los registros de origen y las reglas. El archivo no contiene fuentes y no demuestra propiedad.

- `lolly system import` convierte el archivo en el sistema de diseño del terminal. Consulta [Traer tu sistema de diseño](/info/cli.html#bring-your-design-system).
- `lolly system check` compara los campos de Lolly Design con el archivo. Consulta [Qué sistema de diseño usa un comando](/info/cli-decks.html#which-design-system-a-command-uses).
- Un cliente MCP lee el mismo resumen en `lolly://design-context`. Consulta [Servidor MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, sonido, redacción y reglas

### Tokens

**Tokens** enumera todos los valores con nombre: colores, fuentes, logotipos, esquinas, espaciado y sombras. Las herramientas los leen por su nombre, así que un cambio aquí actualiza todas las herramientas.

::: details Qué puedes cambiar en Tokens
- **Forma y espaciado** tiene **Esquinas redondeadas** (`shape.radius`) y **Rítmico de espaciamiento** (`space.base`). Los cambios se guardan al momento y puedes deshacerlos.
- **Colores.** Lolly comprueba las parejas que las herramientas usan juntas y marca **Contraste débil**. Pulsa una referencia como `{color.brand.spearmint}` para copiar el texto.
- **Más tokens** añade espaciado, tamaños, grosor de trazo, opacidad, rotación, números y sombras como [tokens de diseño](/info/design-tokens.html).
- **Descargar**, **Copiar CSS** y **Añadir desde…** están en la parte superior de la sala.
- **Apariencia de la app (avanzado)** enumera los valores que usan las pantallas de Lolly.
- **Inspeccionar todos los tokens (avanzado)** busca y edita cualquier valor guardado. Antes revisas cada cambio.
:::

### Archivos

Suelta las imágenes, el audio, el vídeo y los archivos Lottie que usa tu marca. Aparecen en [Recursos](/info/using.html#assets-your-library) y en todos los selectores de recursos, y se quedan en este dispositivo.

### Sonido

Escucha **Calma**, **Estable** y **Brillante**, pulsa **Elegir** en uno y después **Guardar sonido**. **Mixto** da a cada uso su propio sonido.

::: details Usos, voces y proyectos de música
- **Usos.** Un uso es el lugar donde suena. Los tres primeros son **Explicar**, **Demostrar** y **Reproducir**. **Añadir un uso** crea otro. **Hacer principal** lo pone por defecto.
- **Música o Con narración** reproduce un uso sin voz o con ella.
- **Otro tema** crea un tema nuevo con los mismos ajustes.
- **Editar en el generador de música** abre [el generador](/info/music-generator.html). **Guardar en este uso** trae los ajustes de vuelta. Si alguien guarda antes el sonido en otra pestaña, se queda su versión y tu cambio no se guarda.
- **Voz** define la voz, su velocidad y el nivel de la música debajo de ella. **Escuchar la voz con la música** reproduce las dos. **Más** tiene las notas de pronunciación y cuánto baja la música cuando habla la voz.
- **Notas y firma** tiene un inicio o un final fijo como archivo de audio propio. Coloca el archivo en tu secuencia, porque la música generada nunca incluye la firma.
- **Detalles** tiene el carácter del sonido. **Registrar una revisión de escucha** guarda un nombre, una fecha y unas notas para esta versión. Cualquier cambio vuelve a dejar el sonido como borrador. Una revisión no abarca los temas creados después.
- **Crear un proyecto de música** empieza un proyecto a partir de un uso. **Tema nuevo** conserva el sonido. Después de cambiar los ajustes, elige **Restaurar el sonido** o **Conservar como propio** antes de guardar o descargar.
- **Compartir.** Un enlace solo lleva los ajustes de la música. Las notas se quedan en el proyecto. Conserva una grabación renderizada si más adelante necesitas exactamente el mismo audio.
:::

### Redacción

Haz una lista de las palabras que hay que evitar con la palabra que se usa en su lugar, los nombres con mayúsculas fijas, la longitud máxima de una frase y algunos ejemplos. Cuando alguien rellena una herramienta, Lolly muestra una sugerencia debajo del campo. Las sugerencias nunca detienen una exportación.

::: details Opciones de redacción
Deja **Usar** vacío cuando una palabra no tiene sustituta. Separa con comas varias palabras que hay que evitar. **Motivo** añade una nota. En Batch, las mismas sugerencias son avisos en **Exceptions**. Lolly Demo tiene una voz que puedes mirar.

`lolly system voice` [comprueba textos en un terminal](/info/brand-skills.html#check-text-against-the-voice). [Tokens de diseño](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) tiene el formato del archivo.
:::

### Reglas

Pulsa **Añadir regla**, elige colores, fuentes, una imagen fija o la longitud del texto, y marca la regla como **Requerido** o **Advisory**. **Renderizar y comprobar ejemplos** prueba tus reglas en un póster, dos diapositivas y un gráfico.

::: details Cómo se comprueban las reglas
- **Las reglas que añades aquí** limitan el póster reutilizable y comprueban las imágenes de ejemplo. No cambian ninguna otra herramienta. **Aprobar y guardar** registra tu propia aprobación en este dispositivo.
- **Las reglas del archivo de tokens**, como las parejas de colores, el peso del texto, la alineación o un logotipo para cada fondo, muestran **Comprobado en Design**. Lolly Design las comprueba en [Antes de exportar](/info/design.html#before-you-export), y `lolly check` comprueba un documento guardado. **Sin comprobar** marca una regla que esta versión no puede comprobar.
- **Kinds of communication** enumera los tipos de comunicación del archivo de tokens con sus propias reglas, como una línea que debe aparecer. Consulta [Una marca, varios tipos de comunicación](/info/kinds-of-communication.html).
- **Ejemplos.** **Prueba tu propio texto** cambia las palabras. **Ver comprobaciones y fuentes** y **Descargar informe de comprobación** muestran lo que se ha medido. **Crear póster reutilizable** guarda un `.lolly` con una composición fija. Comprobar no publica nada.
- **Lolly Demo** tiene cuatro reglas. Es obligatorio que ningún titular vaya en mayúsculas. Se recomienda que el texto corrido vaya alineado a la izquierda, que cada logotipo sea el adecuado para fondos claros u oscuros y que las líneas discontinuas se usen solo en las zonas para soltar archivos.
:::

### Skills

Los [skills de marca](/info/brand-skills.html) son las normas escritas de tu marca para las personas y los agentes de IA. Elige un skill para leerlo y pulsa **Descargar skill (.zip)** o **Copiar como un solo archivo**.

::: details Estado, cobertura y skill básico
Cada skill tiene un estado (**Borrador** o **Aprobado**), un ajuste público o interno y una revisión. **Cobertura** compara el skill con tus tokens: qué comprueba Lolly, qué entra en conflicto, qué coincide y qué es solo orientación. Un sistema de diseño sin skills tiene uno básico que Lolly escribe a partir de sus tokens y sus reglas. Aquí lees los skills, y los editas en sus propios archivos.
:::

::: details Enlaces a cada sala
Añade una clave a `#/start?area=`, por ejemplo `#/start?area=color`.

- Tablero: `overview`
- Colores: `color`
- Tipografía: `type`
- Logotipos: `logos`
- Tokens: `tokens`
- Archivos: `catalogue`
- Sonido: `sound`
- Redacción: `voice`
- Reglas: `usage`
- Skills: `skills`

Las claves son permanentes, y una clave desconocida abre el Tablero. `#/start?source=` abre un origen en **Añadir desde…**: `file`, `pdf`, `image`, `font`, `url` o `page`.
:::

::: details El Tablero, la barra y los elementos iniciales
- **Tablero** muestra el número de colores, fuentes, logotipos, tokens y archivos, cada uno con un enlace a su sala.
- **Nombre.** Edita el nombre en la barra. Intro guarda y Escape cancela. El nombre es también el del archivo exportado.
- **Hazlo tuyo** está en la barra mientras usas un sistema de diseño que viene con la aplicación. El menú tiene **Buscar un estilo**, **Añadir desde…** y **Elige un color**.
- **Inicial** marca un valor que viene con la aplicación y que nadie ha elegido. Los valores iniciales no cuentan como colores tuyos.
- **Teclado.** El tabulador llega a las salas una sola vez. Las flechas, Inicio y Fin pasan de una a otra.
- **Teléfono.** Las salas están en la parte inferior de la pantalla, y **Añadir desde…** está en **Más**.
:::

<!--i:eti-layers-->
## Gestiona tus design systems

Abre **Ajustes → Preferencias → Sistemas de diseño** para cambiar de uno a otro, añadir uno o quitarlo. En un dispositivo solo hay un sistema de diseño activo a la vez.

| Sistema de diseño | Qué puedes hacer |
|---|---|
| El tuyo | Cambiarlo todo. |
| Uno que viene incluido, como Lolly Demo | Editar una copia. El original se queda en la lista. |
| **Gestionado** por una instancia o por la aplicación | Usarlo y descargarlo. Para hacer cambios, pulsa **Hacer una copia editable**. |

::: details Copias, restablecimientos y origen de un sistema
- **Una copia** tiene el nombre del original con la palabra «copia» añadida. **Restablecer al original** descarta los cambios de la copia y te devuelve al original. Exporta antes la copia para conservar los cambios. El trabajo guardado y los archivos subidos se quedan.
- **El sistema inicial en blanco** no tiene copia. Tu primer cambio empieza un sistema de diseño propio, y Lolly te pide su nombre.
- **Fuente del catálogo** muestra quién proporciona un sistema, su recurso de tokens y su versión o suma de comprobación. La etiqueta es **Viene con esta app** o **De esta instancia**.
- **Una compilación con una sola marca fija** se abre en **Esta marca está definida**, con los tokens y las reglas para leer.
- [Lolly Demo en uso](/info/lolly-demo-in-use.html#switch-to-your-own) muestra lo que sustituye tu propio sistema.
:::

::: details Quitar un sistema de diseño
Elige **Quitar** en el menú del sistema. El diálogo muestra qué sistema quedará activo. El trabajo guardado, los archivos subidos y los archivos que usa otro sistema se quedan.

Quitar un sistema incluido solo lo oculta. **Recuperar** lo vuelve a mostrar. Quitar una copia no quita el original. Quitar un sistema de una instancia solo termina la conexión de esa copia.
:::

::: details Cambiar un sistema de diseño que proporciona un servidor
Un administrador cambia el sistema en el servidor. Si tu rol en Lolly Work tiene `brand.edit`, un sistema gestionado también ofrece **Editar para** esa instancia, y **Enviar a**, en **Versiones**, devuelve los cambios. Se envían los colores, las combinaciones de color, los roles de color y la dirección de la página de marca. [Editar esta instancia desde el estudio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) explica los pasos.

Quienes gestionan una instancia pueden leer [Quitar un sistema de diseño del catálogo](/info/configuration.html#removing-a-catalogue-design-system) y [Sistemas de diseño incluidos y locales](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Por dónde seguir

- [Combinaciones de color](/info/colourways.html): varios colores principales en un sistema de diseño.
- [Arquitecturas de marca](/info/brand-architectures.html): divisiones, productos y clientes.
- [Páginas de marca](/info/brand-page.html): un kit de prensa en una sola dirección.
- [Tokens de diseño](/info/design-tokens.html): el formato del archivo.
