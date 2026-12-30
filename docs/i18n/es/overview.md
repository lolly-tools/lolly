# Arquitectura de Lolly

![Icono de Lolly - Una piruleta grande verde y blanca](/info/icon.svg)

Lolly tiene un motor, varios shells y paquetes de herramientas. El motor dibuja cada archivo, un shell ejecuta el motor en una plataforma, y una herramienta es una carpeta de datos que cualquier shell puede cargar. Para saber qué hace Lolly y quién lo usa, lee antes [Cómo funciona Lolly](/info/how-lolly-works.html).

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) describe el motor módulo a módulo y se genera a partir del código. [Modelo de amenazas y límites de confianza](/info/threat-model.html) describe la misma arquitectura como límites de confianza y enumera lo que el motor considera no fiable.

<!--i:eti-layers-->
## Visión general

Arriba están las herramientas, que son datos. El motor, en el centro, no depende de ninguna plataforma. Los shells, abajo, implementan un único contrato, y los catálogos aportan el contenido.

![Las herramientas suministran un manifiesto, una plantilla y hooks al motor compartido. Las shells web, de Tauri y de terminal implementan el puente de capacidades HostV1 y leen herramientas y recursos de los catálogos.](/info/diagrams/concepts/platform-layers.svg)

Todo lo que puedas describir con datos puros y Handlebars pertenece al **motor**. Todo lo que toque el DOM, el sistema de archivos, la red o cualquier API del navegador o del sistema operativo pertenece al **host**, el lado del puente que corresponde al shell. El motor es de código abierto. Nada específico de una marca entra en el motor.

<!--i:eti-folder-shared-->
## Estructura del repositorio

Lolly es un único repositorio. Cada directorio de abajo es un directorio normal, excepto `brands/suse`: un submódulo git **privado** con el paquete de herramientas y el catálogo de SUSE, que una clonación pública no descarga. Un perfil de contenido (`profiles.json`) establece qué paquetes lee una compilación. Cada proceso resuelve su propio perfil y no hay un interruptor global. La [guía de compilación](/info/build-guide.html) incluye el comando de clonación y cómo registrar un cambio dentro del paquete privado.

| Directorio | Contenido |
|---|---|
| `engine/` | El núcleo independiente de la plataforma: cargador, entorno de ejecución, inputs, plantillas, modo URL, unidades y los módulos de formato |
| `shells/` | La aplicación web, las aplicaciones Tauri de escritorio y móviles, la CLI, la TUI y la extensión del navegador |
| `packages/` | El SDK para autores de herramientas (`@lolly-tools/core`), las piezas compartidas de los shells de Node y el renderizador de la documentación, entre otros |
| `community/` | Las herramientas independientes de la marca, además de los paquetes de emoji compartidos |
| `brands/` | Paquetes de marca: `lolly-demo` (Lolly Demo, el sistema de diseño de lolly.tools), `lolly-start` (el inicial, en blanco) y el privado `suse` |
| `services/` | Los servicios opcionales de MCP, certificados y Penpot, y el código de servidor que comparten |
| `schemas/` | JSON Schema para manifiestos de herramienta, entradas de recursos y referencias a recursos |
| `scripts/`, `tests/`, `docs/`, `api/` | Scripts de compilación y de catálogo, las pruebas del motor, esta documentación y los paquetes serverless generados |

::: details Los archivos del motor y las shells que verás primero
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note No hay directorios `tools/` ni `catalog/` en la raíz del repositorio
`packages/node-shell/src/content-roots.ts` usa `profiles.json` para encontrar cada herramienta y el catálogo. Un par real de `tools/` y `catalog/` solo se escribe en el resultado de una compilación, como `dist/`, el contenido de un RPM o una imagen de contenedor, porque un navegador descarga esas dos rutas por HTTP.
:::

<!--i:eti-monitor-->
## Dónde se ejecuta Lolly

Todas las aplicaciones usan el mismo motor y los mismos archivos de herramienta.

- **La aplicación web.** Una aplicación web progresiva. Funciona sin conexión cuando su service worker ha guardado en caché las herramientas y los recursos. No necesita cuenta, y el estado se guarda en IndexedDB en cada dispositivo. Una sola maquetación adaptable sirve para el escritorio y el teléfono. En un teléfono, los controles se convierten en una hoja y los de exportación se abren desde una píldora flotante.
- **Las aplicaciones de escritorio y móviles.** Paquetes Tauri de la misma aplicación web, con diálogos de archivo nativos, estado en el sistema de archivos y uso completo sin conexión.
- **La CLI.** `lolly <tool-id> --input=value --output=file.png` carga el mismo motor en un DOM sin interfaz gráfica y escribe el archivo. Es el modo URL por otro medio de transporte. Consulta [CLI](/info/cli.html).
- **La TUI.** Una aplicación de terminal a pantalla completa pensada para el teclado. Reutiliza el puente de la CLI y guarda las sesiones en disco: en la carpeta de la aplicación de escritorio si está instalada, y si no en `~/.lolly`. Solo arranca un navegador limitado y sin interfaz gráfica cuando un formato lo necesita. Consulta [TUI](/info/tui.html).

![La vista dividida de escritorio: los controles generados a partir del manifiesto a la izquierda y el lienzo en vivo a la derecha](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Con el ancho de un teléfono, el panel de controles está arriba y la vista previa llena la pantalla.

![Un audiograma en una pantalla de 430px de ancho: el panel de controles arriba, el diseño cuadrado terminado abajo y la píldora de exportación flotante](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

La aplicación web también incluye **Batch** (`#/batch`, `shells/web/src/pro/`), una cuadrícula al estilo de una hoja de cálculo que renderiza muchas filas a la vez con una o varias herramientas. Consulta [Batch y Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Ajustes → Capacidades** enumera todo lo que Lolly puede hacer.

![La cuadrícula de Batch con cuatro carteles de sala, uno en cada fila](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Compromisos de arquitectura

Estas decisiones son firmes. Todas las demás decisiones del código dependen de ellas, así que cambiar una supone un esfuerzo considerable.

### 1. Herramientas declarativas, con una vía de escape imperativa

Una herramienta es un manifiesto (`tool.json`), una plantilla (`template.html`) y, de forma opcional, `hooks.js`. **El manifiesto declara las entradas**. Las entradas nunca se deducen de los tokens de Handlebars de la plantilla. La mayoría de las herramientas solo tienen un manifiesto y una plantilla, así que pueden crearlas personas que no programan.

![La barra lateral de Street Map: la sección del lugar abierta con su campo de ciudad y la vista guardada, y otras cinco secciones plegadas debajo, todas generadas a partir del manifiesto](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Las herramientas que calculan valores, como la codificación QR o la forma de un gráfico, añaden hooks: funciones con nombre del ciclo de vida que el entorno de ejecución llama con el puente de capacidades inyectado. Los hooks son un contrato de portabilidad, no un entorno aislado de seguridad. Se ejecutan con un tiempo limitado. Las herramientas cuyos hooks no usan variables globales de la página, y así se ha demostrado, llevan `isolate: true` y se ejecutan en un Worker. [Hooks de herramienta](/info/tool-hooks.html) tiene el ciclo de vida y los límites de tiempo. El [modelo de amenazas](/info/threat-model.html) explica qué contiene y qué no contiene el ejecutor dentro de la página.

### 2. Las herramientas y los recursos son datos, no código empaquetado

Las aplicaciones web y de Tauri descargan los catálogos de herramientas y recursos al arrancar, los almacenan en caché y trabajan con lo almacenado. Una herramienta o un recurso nuevo no requiere una nueva versión de la aplicación. Los bytes de los recursos se verifican con sumas de comprobación SHA-256. El `id` y la `version` de un recurso determinan la invalidación de la caché.

### 3. El puente de capacidades es la única API que ven las herramientas

Las herramientas nunca acceden al DOM fuera de su plantilla, nunca llaman a `fetch` directamente y nunca leen el sistema de archivos. Llaman a métodos `host.*` versionados. El contrato se define en `packages/core/src/host-v1.ts`, dentro del SDK para autores de herramientas `@lolly-tools/core`. Un tercero puede desarrollar con el SDK sin depender del motor. `engine/src/bridge/host-v1.ts` reexporta sus tipos.

| API obligatoria | Qué hace |
|---|---|
| `host.profile` | Los datos del usuario; rellena las entradas mediante `bindToProfile` |
| `host.assets` | Consultas al catálogo, resolución de recursos y selector del host |
| `host.state` | Guardar y cargar ranuras de entradas: IndexedDB en la web, el sistema de archivos en Tauri, memoria en la CLI |
| `host.clipboard` | Escribir texto o una imagen en el portapapeles, con alternativas según la plataforma |
| `host.export` | Rasterizar o serializar el destino del renderizado y la ruta de transformación de archivos en el dispositivo |
| `host.log` | Registro por niveles en el host |

Todas las demás API son opcionales y aditivas: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` y muchas más. El `requires` de un manifiesto enumera las API opcionales que sus hooks llaman sin comprobar antes si existen. Un host al que le falta una de ellas no monta la herramienta. Los hooks comprueban si existen las demás. Algunas, como `recorder`, también necesitan una capacidad del dispositivo que la herramienta declara. `packages/core/src/host-v1/apis.ts` las enumera todas y [API del host](/info/host-api.html) documenta cada una. Añadir un método es una versión menor. Eliminar o cambiar uno es una versión mayor, y v1 sigue funcionando cuando se publica v2.

### 4. Los id de los recursos son para siempre

`lolly/logo/primary` es un contrato. Una vez publicado, un id nunca cambia ni se reutiliza. Un cambio de bytes incrementa `version` en la entrada del recurso. Una sustitución establece `deprecated: true` y, de forma opcional, `replacedBy`. Las referencias existentes siempre se resuelven, así que las sesiones guardadas y los enlaces compartidos siguen funcionando durante años.

### 5. El modo URL es una función de primer nivel

Cada entrada se puede expresar como un parámetro de URL, así que un enlace es un archivo terminado:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Una tarjeta con una cita en letra grande: «Six voices, one room, no amplification», atribuida a Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Cambia un parámetro y obtienes un archivo distinto. Esta paleta consiste en un color semilla, una armonía y un número de pasos:

![Nueve pasos en cuatro tonos, creados a partir de un solo color de partida](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

La CLI construye el mismo estado de URL a partir de sus argumentos y ejecuta el mismo proceso, así que no puede divergir de la aplicación. `engine/src/url-mode.ts` analiza y serializa el estado de URL. Los nombres reservados (`format`, `width`, `dpi`, `c2pa`, `z` y otros) nunca se pasan a una herramienta. [Parámetros de URL reservados](/info/url-parameters.html) los enumera todos. Los recursos se pasan por `id` y se resuelven con `host.assets.get()` antes de rellenar la plantilla.

### 6. El almacenamiento pasa por el puente

La aplicación web usa IndexedDB, Tauri el sistema de archivos y la CLI la memoria. Las herramientas solo ven `host.state.save(slot, data)` y `host.state.load(slot)`, nunca `localStorage`. Se pueden conservar varias sesiones con nombre por herramienta sin tener cuenta. Como todo el almacenamiento pasa por el puente, ese estado también es portátil. `shells/web/src/data-transfer.ts` exporta el estado como un único archivo `lolly-backup` que se puede importar en cualquier otra instalación ([Transferencia de datos](/info/data-transfer.html)). [Sync](/info/sync.html) envía el mismo paquete al almacenamiento que elige cada persona.

### 7. Las etiquetas de madurez indican qué es una herramienta

Cada manifiesto define `status: official | community | experimental`. La galería ordena por estado. Las herramientas experimentales añaden por defecto una marca de agua a sus exportaciones: el entorno de ejecución la activa salvo que quien llama pase `watermark: false`. Las herramientas que trabajan en el dispositivo están exentas. El proceso de catálogo propio de un equipo se apoya en estas etiquetas.

### 8. Las entradas tienen un tipo en el manifiesto

Un input tiene un `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` o `file`. El host dibuja un control para cada tipo, así que las herramientas no escriben código de controles. Cualquier input puede llevar `bindToProfile`. Tres tipos son los más importantes:

- **`asset`**, con `filter` y `allowUpload`, es el puente al sistema de recursos. `allowUpload: false` limita un espacio a los recursos de la biblioteca. Los archivos que sube una persona usan el mismo tipo `AssetRef` que la biblioteca.
- **`blocks`** es un grupo de campos que se repite y se edita en un panel lateral. Lo usan Agenda, Wayfinding, Diagrams y otras. Al hacer clic en un bloque dibujado, el foco va a su fila.
- **`file`** conserva en memoria el archivo de la persona para utilidades que trabajan en el dispositivo, como Lolly Clean y Lolly Pages, y **`vector`** agrupa un conjunto fijo de números en un solo control.

### 9. Las plantillas no contienen lógica

Las plantillas son Handlebars, así que pueden escribirlas personas que no programan. `{{x}}` escapa el contenido y `{{{x}}}` es una elección explícita. La lógica va en `hooks.js`, donde se puede revisar. Muchas plantillas usan `{{{` para el marcado que ha calculado un hook, así que cada hook debe escapar lo que entrega. Las funciones auxiliares son `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` y `media`, además de `icsStamp`, `rfcText`, `csvCell` y `arrow` para las plantillas asociadas `.ics`, `.vcf` y `.csv`. [Plantillas y renderizado](/info/tool-rendering.html) las explica.

### 10. Las herramientas componen herramientas

Una herramienta puede incrustar el renderizado de otra sin importaciones entre herramientas. El motor resuelve la composición. Un manifiesto puede declarar `composes: [{ id, tool, inputs }]` y colocar el elemento hijo con `{{asset <id>}}`. Una URL de incrustación portable (`https://lolly.tools/tool/<id>.svg?…`) renderiza el hijo localmente; Lolly Design coloca así un código QR o un gráfico en vivo. Un hijo SVG se mantiene vectorial dentro de un padre SVG o PDF. Los hijos son elementos intermedios y nunca reciben marcas de agua ni sellos. Una shell que no puede renderizar un hijo deja la ranura vacía y el padre sigue renderizándose. [Composición y superposiciones de marca](/info/tool-composition.html) tiene los detalles.

<!--i:eti-scissors-->
## Lo que decidimos no hacer

- **Sin JavaScript arbitrario en las plantillas.** La lógica va en `hooks.js`.
- **Sin servidor de recursos obligatorio.** Cada persona añade sus propios archivos a Recursos en la aplicación y entrega el trabajo como una sesión: un enlace para los campos y los ajustes, un archivo `.lolly` cuando incluye archivos subidos. Una sesión compartida puede convertirse en una plantilla en el selector de una herramienta. Una organización que quiera un catálogo gestionado puede usar el catálogo, las aprobaciones y las políticas de Lolly Work, o gestionar el paquete de marca en git y revisar allí los cambios.
- **Sin control de acceso forzoso.** La aplicación abierta es pública por defecto. Las etiquetas de madurez y las marcas de agua cubren el riesgo para la marca. El inicio de sesión de la organización, los roles y las políticas los aporta Lolly Work cuando un equipo los quiere.
- **Sin base de datos central.** El estado de cada persona se queda en cada dispositivo, y Sync, que es opcional, lo copia al almacenamiento que ella elige, nunca a una base de datos de Lolly.
- **Sin código compartido entre las herramientas y el motor.** El motor y las herramientas de la comunidad son de código abierto. Un paquete de marca como el privado `brands/suse/` tiene sus propias herramientas y su catálogo, con sus propias condiciones. Ninguna herramienta importa desde `engine/`.

<!--i:eti-refresh-->
## El ciclo de vida de un renderizado

Alguien abre `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Arranque.** La aplicación web abre IndexedDB, construye el puente de capacidades y sincroniza los catálogos de herramientas y recursos, o los carga de la caché si no hay conexión.
2. **Ruta.** La ruta selecciona la vista de herramienta para `qr-code`, con la consulta como valores iniciales.
3. **Carga.** `loadTool` descarga `tool.json`, lo valida con el esquema y descarga la plantilla, los estilos y los hooks.
4. **Lectura del enlace.** `parseUrlState` convierte los parámetros en valores de input. Una referencia a un recurso como `?logo=lolly/logo/primary` se convierte en un `{ id }` sin resolver.
5. **Inicio del entorno de ejecución.** `createRuntime(tool, host, initialValues)` construye el modelo de inputs con los datos del perfil, los valores por defecto y el enlace, resuelve las referencias a recursos, carga los hooks y llama a `onInit`.
6. **Renderizado.** El shell se suscribe al entorno de ejecución, dibuja los controles a partir del modelo y escribe la plantilla rellena en `#tool-canvas`.
7. **Interacción.** Al escribir se llama a `runtime.setInput`, que aplica las restricciones, llama a `onInput`, vuelve a rellenar la plantilla y la dibuja de nuevo.
8. **Exportación.** **Descargar** llama a `runtime.export(node, format)`, y el `host.export` del shell produce el archivo: una imagen de mapa de bits, un vector a partir del recorrido del DOM, un PDF, un documento o uno de los demás formatos de `schemas/tool.schema.json`. Las unidades físicas se convierten según el formato. Los metadatos y las Content Credentials se incrustan cuando el formato lo permite. Las herramientas experimentales reciben su marca de agua del host, no de la herramienta. [Plantillas y renderizado](/info/tool-rendering.html) y [Exportar un archivo](/info/exporting.html) explican el paso de exportación.

![El panel de exportación que abre ?options: nombre y formato del archivo, tamaño y los botones que escriben el archivo](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

El mismo ciclo de vida se ejecuta en Tauri y en la CLI con un DOM sin interfaz gráfica, donde la salida va a un archivo o a stdout.

<!--i:eti-stamp-->
## Licencias

El código, incluidos `engine/`, `shells/`, `services/`, `schemas/` y el generador de la documentación, tiene licencia MPL-2.0 y está en un único repositorio público, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). El texto de la documentación tiene licencia CC BY-SA 4.0. Cada paquete de marca tiene sus propias condiciones en su `NOTICE.md`: las herramientas de la comunidad son MPL-2.0 y el paquete privado de SUSE es propiedad de SUSE. [Acerca de](/info/about.html) tiene la nota completa sobre licencias.
