# Encontrar y recuperar tu trabajo

Lolly guarda tu trabajo en el navegador o la aplicación que usaste. Busca tu caso en la tabla:

| Qué hiciste | Dónde mirar |
|---|---|
| Pulsaste **Guardar como** o **Guardar** | [**Proyectos**](#find-something-you-saved) |
| Pulsaste **Descargar** | Tu [carpeta de descargas](#find-a-file-you-downloaded) y **Recursos** |
| No guardaste, en una [herramienta que guarda mientras trabajas](#which-tools-save-as-you-work) | **Proyectos** e [**Historial**](#go-back-to-an-earlier-version) |
| No guardaste, en otra herramienta | La pestaña en la que trabajabas, hasta que la cierres |
| Lo eliminaste en la aplicación | [**Papelera**](#get-back-something-you-deleted), durante 30 días |

::: figure find-your-work-places
Dónde guarda Lolly tu trabajo
:::

Con [Sync](/info/sync.html) activado, tus otros dispositivos también tienen tu trabajo.

::: details Encontrar trabajo compartido en Lolly Work (opcional)
Inicia sesión en el Lolly de tu organización y mira en **Proyectos → Proyectos de equipo**. Ves las sesiones a las que tienes acceso, en cualquier dispositivo. Iniciar sesión no recupera tu trabajo personal.

En una [colaboración de trabajo](/info/collaborate.html#collabs-through-lolly-work-optional), espera a que aparezca **Saved to work** antes de salir. Si falta un proyecto compartido, comprueba que estás en el espacio de trabajo correcto y pregunta por el acceso a quien lo gestiona. Borrar los datos del navegador no elimina la copia del servidor de la organización.
:::

<!--i:eti-search-->
## Encontrar algo que guardaste

1. Pulsa **Inicio**, arriba a la izquierda de la herramienta.
2. Abre la pestaña **Proyectos**, que en un teléfono es un icono de carpeta.
3. Abre la carpeta del proyecto o escribe en la barra de búsqueda, al pie de la pantalla.

Un elemento tiene el nombre de archivo que escribiste, o el de su herramienta si no escribiste ninguno. Al abrirlo recuperas todos los ajustes.

Si no encuentras un elemento:

- Mira en la [Papelera](#get-back-something-you-deleted).
- La búsqueda en una carpeta abarca esa carpeta y sus subcarpetas. Elige **Buscar en todos los proyectos…** para mirar en el resto.
- Otro navegador, una ventana privada u otro dispositivo empiezan vacíos. Usa [Sync](/info/sync.html) o [traslada tu trabajo](#move-your-work-to-another-device).
- Comprueba qué cuenta y qué espacio de trabajo tienes abiertos.

::: details Trabajar con Proyectos

- **Carpetas.** Pon sesiones en carpetas, y carpetas dentro de carpetas. Arrastra un mosaico a una carpeta o elige **Mover a…**. Un mensaje te ofrece entonces **Deshacer**.
- **Opciones de vista**, el botón de los controles deslizantes de arriba a la derecha, tiene **Cuadrícula**, **Tarjeta** y **Lista**. Ordena por nombre, fecha de creación, última modificación, tamaño o, dentro de una carpeta, herramienta.
- **Nuevo recurso** abre el selector. Elige **Plantillas** para empezar con una plantilla guardada.
- **Seleccionar varios** en un ordenador: marca mosaicos, arrastra un recuadro a su alrededor o haz clic con Shift. Después elige **Renderizar selección**, **Mover a…**, **Nueva carpeta** o **Eliminar**.
- **Editar juntos** abre de dos a ocho sesiones una junto a otra. **Editar como hoja** abre cualquier selección como filas en la cuadrícula de Batch.
- **Carpeta de renderizado** exporta todas las sesiones de una carpeta y sus subcarpetas en un solo `.zip`.
- **El menú de un mosaico** tiene **Compartir enlace**, **Cambiar nombre**, **Duplicar** y **Mover a…**. Haz clic con el botón derecho en el mosaico, o pulsa **•••** en un teléfono. Un enlace no incluye las imágenes de tu dispositivo. Consulta [Compartir tu trabajo](/info/using.html#sharing-your-work).
- **Ver sesiones** muestra solo el trabajo hecho con algunas herramientas. Marca antes las herramientas en la galería.

![Opciones de vista en Proyectos](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Si cerraste la pestaña o saliste de la herramienta

- **Cerraste la pestaña.** El trabajo sin guardar se pierde, salvo en las [herramientas que guardan mientras trabajas](#which-tools-save-as-you-work). Abre ese trabajo desde **Proyectos**.
- **Recargaste la página.** Tus ajustes vuelven. En una herramienta que no guarda mientras trabajas, se pierden las imágenes y los archivos de tu dispositivo, y también los textos de una línea de más de 150 caracteres.
- **Pulsaste Inicio o el botón de volver de la aplicación.** Lolly pregunta por los cambios sin guardar. **Save & leave** los guarda y **Salir de todos modos** los descarta.

::: warning Cerrar la pestaña no pide confirmación
Cerrar la pestaña, recargar y el botón Atrás del propio navegador nunca preguntan. Pulsa **Guardar como**, o **Guardar** en el panel de exportación, antes de salir de una herramienta.
:::

**Si elegiste Salir de todos modos por error**, abre la página **Historial**, busca los cambios en **Cambios** y pulsa **Abrir como copia**. Historial conserva los cambios descartados durante 30 días, solo en las herramientas que guardan mientras trabajas.

::: details Qué herramientas guardan mientras trabajas
En la aplicación web, todas las herramientas que crean un documento guardan mientras trabajas, como Lolly Design, Lolly Chart, Text y QR Code. Tu primer cambio añade el trabajo a **Proyectos**.

Estas no guardan mientras trabajas:

- las herramientas que trabajan con un archivo tuyo, como Redact o Sign. Lolly nunca guarda una copia de ese archivo.
- las herramientas que graban, como Record y Lolly Screen Capture
- una herramienta sin nada que cambiar, como Countdown
- las aplicaciones de escritorio y móviles
- cualquier herramienta mientras trabajas en directo con otra persona

Al volver a abrir la herramienta desde la pantalla de inicio empiezas una creación nueva. Abre la anterior desde **Proyectos**.

**3D y Lolly Darkroom** no guardan los archivos que cargas en ellas, como un modelo 3D o una LUT. Conserva el original, porque la herramienta te lo vuelve a pedir.

**Con Sync activado**, el trabajo va a tus otros dispositivos. Sus versiones anteriores se quedan en el dispositivo donde se hicieron.

**En dos pestañas**, se conserva lo último que se guardó. El otro trabajo está en **Borradores protegidos**, en Historial, con **Abrir borrador como copia**.
:::

::: details Cuándo tienes que guardar tú
Una nota junto a los controles de edición muestra qué debes conservar.

- **Una herramienta que trabaja con tu archivo:** guarda tus ajustes y conserva el archivo original.
- **Una herramienta de grabación, o una utilidad sin Guardar:** guarda o descarga el resultado antes de salir.
- **Una colaboración privada a la que te uniste:** tienes una copia temporal. Guarda la tuya antes de que termine la sesión. La persona que te invitó conserva el documento y su historial.
:::

<!--i:eti-download-->
## Encontrar un archivo que descargaste

Mira en la lista de descargas de tu navegador. El navegador no le dice a Lolly dónde ha puesto el archivo.

Si no ha aparecido ningún archivo, pulsa **Reintentar descarga**, debajo de **Descargar**, antes de salir de la herramienta. En Chrome, Edge y otros navegadores basados en Chromium, **Guardar archivo…** te deja elegir una carpeta.

Lolly también conserva:

- **Una copia del archivo**, en **Recursos**, en **Tus archivos subidos**. Con un vídeo o un archivo de más de 50 MB pregunta antes, y un zip no se copia. Para detener las copias, desactiva **Guardar mis renderizados en mi biblioteca** en **Ajustes → Preferencias → Tus renders**.
- **Los ajustes de tus últimas 24 descargas**, en **Exportaciones recientes**, dentro de **Proyectos**. No se incluyen las imágenes ni los archivos de tu dispositivo.

::: details En las aplicaciones de escritorio y móviles

- **Escritorio:** los archivos van a una carpeta **Lolly** dentro de tu carpeta **Descargas**. Pulsa **Mostrar en la carpeta** debajo de **Descargar**, o elige **Open Exports Folder** en el menú **Window** o **Exportaciones**. Un segundo archivo con el mismo nombre se guarda como «nombre (1)».
- **iPhone y iPad:** las imágenes y los vídeos van a **Fotos**. Todos los archivos están también en la app **Archivos**, en **Lolly**. Lolly puede añadir a Fotos, pero no puede leer tu fototeca. Con otros archivos, o sin permiso, se abre la hoja para compartir. Para cambiar el permiso, abre **Ajustes → Apps → Lolly → Fotos** en tu dispositivo.
- **Android:** se abre el menú para compartir. Elige adónde va el archivo.

En iPhone, iPad y Android, un archivo nuevo reemplaza a otro anterior con el mismo nombre.
:::

<!--i:eti-history-->
## Volver a una versión anterior

En las [herramientas que guardan mientras trabajas](#which-tools-save-as-you-work):

1. Pulsa **Historial**, el botón del reloj junto a **Deshacer** y **Rehacer**. En un teléfono, pulsa antes **•••**.
2. Busca la versión por su fecha y hora.
3. Pulsa **Abrir como copia**. La copia está en **Proyectos**, y el trabajo que tenías abierto no cambia.

Para conservar una versión, pulsa **Name version**, escribe un nombre y pulsa **Keep milestone**.

En cualquier herramienta, **Deshacer** retrocede por tus últimos 100 cambios hasta que sales de la herramienta o recargas. Con Sync activado, [**Restaurar una copia anterior**](/info/sync.html#how-sync-keeps-your-work-safe) devuelve todo lo del dispositivo a un día anterior.

::: details El panel Historial y la página Historial
**El panel.** En Lolly Design, **Historial** está en la barra superior. En las herramientas sin **Deshacer**, está junto a **Inicio**.

- Las filas **Punto de control automático** se crean mientras trabajas. Las filas **Versión guardada** son las veces que guardaste.
- **Borradores protegidos** tiene tus últimos cambios entre un punto de control y otro.
- **Lolly Compare** y **Comprobar recursos** te ayudan a elegir una versión.
- **Todo el historial de este dispositivo** muestra todas las creaciones.

**La página.** En la aplicación web, pulsa el botón del reloj, arriba a la derecha de la pantalla de inicio, o abre `#/history`.

- **Recientes** tiene tus creaciones, con **Reanudar**.
- **Cambios** tiene los puntos de control, las descargas y los resultados de Convert. Una descarga tiene **Reopen settings**.
- **Milestones** tiene las versiones con nombre.

En las aplicaciones de escritorio y móviles, el botón del reloj abre **Tu trabajo reciente**, con tus últimas sesiones guardadas y exportaciones.

**Cuánto tiempo se conservan las versiones.** Lolly conserva un punto de control automático por minuto de la última hora, uno por hora del último día, uno por día durante 30 días y después uno por semana. Las versiones guardadas y con nombre se quedan todas. Al eliminar una creación, sus versiones van a la **Papelera**.

Cuando Historial está lleno, Lolly elimina primero los puntos de control automáticos más antiguos de las creaciones que no has abierto en 30 días. Lo que guardas se conserva siempre como trabajo actual, e Historial muestra una nota si no ha podido conservarlo como versión.
:::

<!--i:eti-folder-move-->
## Trasladar tu trabajo a otro dispositivo

| Para | Usa |
|---|---|
| Mantener iguales tus dispositivos | [Sync](/info/sync.html) |
| Trasladarlo todo una vez | **Exportar mis datos**, más abajo |
| Enviar un diseño o un proyecto | [Un archivo .lolly](/info/using.html#the-lolly-file) |

1. En el dispositivo antiguo, abre **Ajustes → Preferencias → Almacenamiento** y pulsa **Exportar mis datos** en **Mover a otro dispositivo**. Obtienes un solo archivo `.zip`.
2. Copia el archivo en el dispositivo nuevo.
3. En el dispositivo nuevo, pulsa **Importar datos…** en el mismo sitio, elige el archivo y pulsa **Importar**.

Importar no elimina nada. Si los dos dispositivos tienen un mismo elemento, se conserva el guardado más tarde. Tus datos en el dispositivo nuevo se quedan, y los que estén vacíos se rellenan.

::: details Qué contiene el archivo de copia de seguridad

- **En el archivo:** tu perfil, las carpetas, la Papelera, las plantillas y los favoritos; las sesiones guardadas; las imágenes, fuentes y logotipos subidos; las copias de tus descargas; los sistemas de diseño; las preferencias; los resultados de Convert; y el historial de versiones de la aplicación web.
- **Fuera del archivo:** los inicios de sesión, las claves, la frase de contraseña de Sync, la lista de descargas recientes, las descargas sin conexión y los modelos de IA.
- **El historial de versiones** solo está en este archivo, no en Sync ni en un archivo `.lolly`. Si el historial es demasiado grande, se dejan fuera los puntos de control automáticos más antiguos, y la exportación muestra cuántos.
- **Una copia de Sync** también se abre con **Importar datos…**. Una copia cifrada necesita tu frase de contraseña.
- **Export my data & render everything** añade un segundo zip, con cada sesión guardada como archivo terminado.
- **La aplicación de terminal** tiene su propio formato de copia de seguridad, que las demás aplicaciones no pueden leer.

[Transferencia de datos](/info/data-transfer.html) tiene el formato completo.
:::

<!--i:eti-globe-->
## Si borras los datos de tu navegador

::: warning Borrar los datos de este sitio elimina tu trabajo
Lolly no puede recuperar tu trabajo. Antes, pulsa **Exportar mis datos** en **Ajustes → Preferencias → Almacenamiento** y guarda el archivo en otro sitio.
:::

Pierdes el trabajo guardado, las imágenes, las fuentes, los sistemas de diseño, el historial de versiones y las descargas sin conexión. Sigues teniendo los archivos que descargaste, un archivo de **Exportar mis datos**, una copia de [Sync](/info/sync.html) y los enlaces que compartiste.

![Almacenamiento en Ajustes, en un teléfono](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Borrar todos mis datos**, al pie de Almacenamiento, te pide que escribas una palabra y desactiva Sync. Después elimina lo mismo del navegador, además de tu perfil, los ajustes, la Papelera, los resultados de Convert y los modelos de IA.

**Cuando queda poco espacio**, el navegador puede vaciar el almacenamiento de Lolly por su cuenta. Para pedirle que conserve tu trabajo, abre **Ajustes → Preferencias → Disponible sin conexión** y pulsa **Proteger descargas**. Si ahí ves **Protected**, el navegador ha aceptado. Si no, guarda una exportación reciente.

Vaciar un navegador web no afecta a las aplicaciones de escritorio y móviles. [Ajustes](/info/dashboard.html#storage) tiene los botones que liberan espacio.

::: details Dónde guardan las sesiones las aplicaciones de escritorio y móviles
Hay un archivo por cada sesión guardada, en una carpeta `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, o la misma ruta en `$XDG_DATA_HOME`
- iPhone, iPad y Android: el almacenamiento propio de la aplicación, que la app Archivos no muestra

Las imágenes de las sesiones están en `saved-state/previews/`. Las imágenes subidas y los sistemas de diseño están en el almacenamiento interno de la aplicación. La aplicación de terminal y la línea de comandos [leen la misma carpeta](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Recuperar algo que borraste

Pulsa **Deshacer** en el mensaje que aparece al eliminar. Más tarde, durante 30 días:

1. Abre la **Papelera** en **Proyectos**, en **Recursos → Tus archivos subidos** o en **Ajustes → Preferencias → Almacenamiento**.
2. Pulsa **Restaurar** junto al elemento. Vuelve a su carpeta.

Las sesiones guardadas, las carpetas, los archivos subidos y las fuentes van a la Papelera, y una sesión conserva allí su historial de versiones. **Eliminar para siempre** y **Vaciar papelera** los eliminan definitivamente.

::: warning Algunas eliminaciones son inmediatas
Un sistema de diseño, un logotipo o tu foto de perfil no van a la Papelera. La línea de comandos y la aplicación de terminal también eliminan al momento.
:::

Un archivo de **Exportar mis datos**, o **Restaurar una copia anterior** en Sync, puede recuperar lo que la Papelera no tiene.
