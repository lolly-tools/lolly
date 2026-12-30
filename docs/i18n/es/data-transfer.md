# Transferencia de datos: el paquete `lolly-backup`

Un paquete de copia de seguridad traslada la biblioteca personal que Lolly conserva en el dispositivo: expórtala en una instalación, lleva el archivo (USB, AirDrop, un correo a ti mismo o un recurso compartido de red) e impórtalo en otra. La exportación y la importación no necesitan servidor, y el destino puede estar sin conexión.

Esta es la especificación del formato para quienes crean entornos, herramientas o scripts en torno a las copias de seguridad. Para trasladar tu propio trabajo, lee [Trasladar tu trabajo a otro dispositivo](/info/find-your-work.html#move-your-work-to-another-device).

![Los dos botones que trasladan una instalación completa: Export my data escribe un zip e Import data lo vuelve a leer](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dstorage-section&width=1440&height=1800&dpi=192&waitMs=2400&css=.store-move%3Ediv%3Anth-of-type%282%29%2C.store-move%3Ep%3Alast-of-type%7Bdisplay%3Anone%7D&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dmove%5D%3Esummary&walker=1&format=svg&cropSelector=%5Bdata-store-group%3Dmove%5D&dark=1&filename=pd-transfer-controls)

::: note Alcance
Un paquete contiene *datos de usuario*, no herramientas del catálogo. Las herramientas y los recursos del catálogo se sincronizan por separado y se da por hecho que están en el destino, en el peor caso en una versión superior. Las herramientas que ha creado una persona están en `profile.json`. Importar nunca instala ni actualiza una herramienta del catálogo.
:::

<!--i:eti-badge-check-->
## Objetivos

- <!--i:box--> **Un formato, todos los entornos.** La aplicación web, las aplicaciones de escritorio y móviles y los futuros entornos comparten la misma envoltura y los mismos esquemas de partes. Las partes opcionales dependen de las capacidades de cada entorno, y se informa de las partes no compatibles. Cada puente de capacidades proporciona su adaptador de almacenamiento.
- <!--i:shieldcheck--> **Resiste el traslado.** Un paquete dañado o truncado durante el traslado falla al importarse con un error y nunca se restaura a medias.
- <!--i:clock--> **Perdura más allá de esta versión.** Una aplicación antigua importa las partes que reconoce de un paquete más reciente. Un formato incompatible se rechaza sin problemas.
- <!--i:check--> **Se puede combinar con seguridad.** Importar en una instalación que ya está en uso nunca borra nada que no estuviera en el paquete.

<!--i:eti-package-->
## La envoltura

Un paquete es un `.zip` normal. Se conserva intacto en cualquier traslado, y cualquier herramienta para descomprimir ZIP puede inspeccionar el contenido.

La descarga lleva el nombre de su propietario: `LollyTools-<First>-<Last>-<YYYY-MM-DD>-<n>.zip`, por ejemplo `LollyTools-Ada-Lovelace-2026-06-26-1.zip`. El nombre y el apellido proceden del perfil y se omiten cuando no están definidos: sin perfil resulta `LollyTools-2026-06-26-1.zip`, y con solo un nombre resulta `LollyTools-Ada-2026-06-26-1.zip`. Cada nombre se convierte en un token válido para nombres de archivo (se conservan letras y dígitos Unicode, se eliminan espacios y puntuación, con un máximo de 32 caracteres). `<n>` es una secuencia por día y por dispositivo, así que las exportaciones repetidas en un día no coinciden y mantienen el orden. `backupFilename()` en `data-transfer.ts` construye el nombre. El nombre no cambia el contenido del zip.

| Ruta | Obligatorio | Contenido |
|---|---|---|
| `manifest.json` | sí | ID de formato, versiones, recuentos e integridad por parte. Un lector lee primero este archivo. |
| `profile.json` | si está definido | El registro `me` del usuario: nombre, contacto, referencia de la foto e indicadores, además de carpetas, Papelera, esquemas de proyecto, plantillas del usuario y herramientas creadas por el usuario, favoritos, herramientas ocultas, idioma y elección de emojis. Se lee mediante `host.profile`. |
| `sessions.json` | sí | Cada sesión guardada: posición, ID y versión de la herramienta, etiqueta, miniatura (URL de datos) y datos de entrada completos. Se lee mediante `host.state`. En el dispositivo cada imagen se guarda una vez, según el hash de sus bytes, y la copia de seguridad escribe la misma URL de datos que escribía una versión anterior, así que una versión anterior la restaura sin cambios. |
| `assets.json` | sí | Metadatos de cada recurso subido (imágenes, fuentes, tokens de marca, logotipos, copias guardadas de descargas), cada uno con una referencia a sus bytes en `assets/blobs/`. |
| `assets/blobs/<n>.<ext>` | por recurso | Los bytes originales del recurso, guardados sin comprimir porque la mayoría ya son formatos comprimidos. La extensión es solo orientativa; el tipo MIME de `assets.json` es el que manda. |
| `assets/blobs/<n>.c2pa` | si existe | Content Credentials extraídas como bytes binarios exactos, con la referencia `_credentialFile` en el registro del recurso. No son claves de firma del dispositivo. |
| `design-systems.json` | si existe | Los sistemas de diseño creados o añadidos en esta instalación, como `{ active, records }`. Consulta [Reglas de importación](#import-rules). |
| `file-history.json` | opcional | Instantáneas con versión de los recursos, informes de operaciones de archivo terminadas y manifiestos de lotes completos, con su propia versión. Lo aporta el adaptador interno de copias `fileHistory` del shell. |
| `revision-history.json` | opcional, copias manuales | ID estables de las creaciones, puntos de control conservados, miniaturas y borradores de recuperación rotativos. Lo aporta `host.state.history.backup` donde es compatible. |
| `file-history/versions/` | por instantánea | Bytes anteriores del recurso y credenciales extraídas, exista o no todavía el recurso actual. |
| `file-history/results/` | por operación terminada | Bytes de salida exactos. No se conserva ni se incluye ningún archivo original elegido para convertir. |
| `prefs.json` | sí | Preferencias locales del usuario: `theme`, `sidebarWidth` y el recuento de actividad `ct-metrics`. |
| `lolly.txt` | sí | Un resumen legible del paquete (recuentos, perfil, nombre de archivo) para quien abra el zip sin Lolly. Se regenera en cada exportación y se reconoce al importar, así que nunca cuenta como parte omitida. Se escribe después del mapa de integridad, por lo que el mapa no cubre este archivo. |

::: details Cómo escribe la exportación el zip
La exportación escribe el zip una parte cada vez (`shells/web/src/lib/zip-stream.ts`). Los archivos subidos, los resultados guardados y las versiones guardadas de recursos se leen en fragmentos de 4 MiB, nunca enteros. Primero se comprueban los resultados y las versiones guardadas frente a su SHA-256 registrado. Después se lee cada archivo para calcular su suma de comprobación y su resumen criptográfico de integridad, y el zip hace referencia al archivo en su ubicación.

No se recodifica nada. Cada parte conserva sus bytes y su resumen criptográfico exactos, así que un archivo con Content Credentials conserva los bytes que cubre su firma. Para las mismas partes y el mismo momento, el zip es idéntico al del escritor anterior en memoria, salvo que un archivo de historial de más de 16 MiB se comprime por partes. `tests/backup-streaming.test.ts` lo comprueba frente a resúmenes criptográficos de referencia registrados.

En una biblioteca sintética de 192 MiB, medido en Node, terminar la copia de seguridad consumió entre unos 125 y 150 MiB adicionales a la biblioteca, frente a unos 850 MiB del escritor en memoria (`node scripts/bench-backup-finalise.ts`). La importación sigue leyendo el zip entero en memoria.
:::

<!--i:eti-file-->
## `manifest.json`

```json
{
  "format": "lolly-backup",
  "formatVersion": 3,
  "minReader": 1,
  "app": "lolly",
  "exportedAt": "2026-06-22T09:30:00.000Z",
  "counts": { "profile": true, "sessions": 2, "userAssets": 4, "prefs": 3, "assetVersions": 1, "fileOperations": 1 },
  "integrity": {
    "profile.json": "sha256-…",
    "sessions.json": "sha256-…",
    "assets.json": "sha256-…",
    "assets/blobs/0.bin": "sha256-…",
    "file-history.json": "sha256-…",
    "file-history/versions/0.bin": "sha256-…",
    "file-history/results/0.bin": "sha256-…",
    "prefs.json": "sha256-…"
  }
}
```

| Campo | Significado |
|---|---|
| `format` | Siempre `lolly-backup`. Un archivo sin él se rechaza como "no es una copia de seguridad de Lolly". |
| `formatVersion` | La estructura con la que se **escribió** este paquete. Se incrementa con cualquier cambio en el conjunto o la estructura de las partes. Los lectores **no** basan la aceptación en este campo. |
| `minReader` | La versión mínima del lector que puede importar este paquete **con seguridad**. Este es el campo en el que los lectores basan la aceptación. |
| `app` | Id de la aplicación que lo produjo, para diagnóstico. |
| `exportedAt` | Marca de tiempo ISO de la creación del paquete. |
| `counts` | Lo que incluyó el escritor, para mostrarlo y comprobar su coherencia. |
| `integrity` | Opcional. Asocia cada parte salvo `manifest.json` a un resumen criptográfico `sha256-<base64>` de estilo SRI de sus bytes **sin comprimir**. |

<!--i:eti-tag-->
## Política de versiones

Dos números de versión permiten que el formato crezca sin dejar atrás las instalaciones antiguas.

![Un cambio en el formato del paquete es aditivo, que los lectores antiguos pueden ignorar, o incompatible, en cuyo caso una importación incorrecta corrompe los datos. Un cambio aditivo incrementa formatVersion y mantiene minReader; uno incompatible incrementa formatVersion y aumenta minReader. Un lector importa cuando minReader es como máximo su propia versión.](/info/diagrams/concepts/backup-version-gate.svg)

- Un lector importa un paquete cuando `manifest.minReader` es como máximo su propia versión de lector. Lo rechaza, con «needs a newer version of the app», solo cuando el paquete exige un lector más reciente.
- Un cambio **aditivo**, como una parte opcional nueva o un campo opcional nuevo en el manifiesto, sube `formatVersion` y no toca `minReader`. Las aplicaciones antiguas siguen importando todas las partes que reconocen, y las que no reconocen se indican como omitidas, no se descartan en silencio.
- Un cambio **incompatible**, en el que importar mal una parte daña los datos o una parte opcional pasa a ser obligatoria, sube `minReader`. Las aplicaciones antiguas rechazan entonces el paquete en vez de importar algo que no pueden manejar.
- Si un paquete futuro define `formatVersion` pero no `minReader`, los lectores se guían por `formatVersion` y tratan el cambio como incompatible.

::: note Regla práctica para autores
Si todos los lectores existentes seguirían funcionando correctamente al ignorar tu adición, el cambio es aditivo: incrementa `formatVersion` y deja `minReader` como está. En caso contrario, aumenta `minReader`.
:::

<!--i:eti-shield-check-->
## Integridad

Cuando `manifest.integrity` está presente, un lector comprueba el SHA-256 de cada parte enumerada **antes de escribir nada**. Una discrepancia ("no superó la comprobación de integridad") o una parte ausente ("incompleto") detiene la importación, así que no hay restauración parcial. Esto detecta daños del traslado: un AirDrop truncado, una pasarela de correo que recodificó el adjunto, un sector USB defectuoso.

La integridad se aplica en la medida de lo posible. Se escribe solo donde Web Crypto está disponible (todos los contextos seguros de navegador y Node moderno) y se comprueba solo cuando están presentes tanto el mapa como Web Crypto. Un paquete sin el mapa, como uno anterior a la existencia de la integridad, se importa sin cambios: "no se puede verificar" nunca cuenta como "corrupto".

El manifiesto no se enumera a sí mismo ni al `lolly.txt` regenerado.

<!--i:eti-download-->
## Reglas de importación

Una importación se ejecuta en uno de dos modos.

- **Merge** es lo que hacen **Importar datos…** y la primera conexión de Sync, **Traer a este dispositivo**. Los datos del destino se quedan, y no se toca nada ajeno al paquete.
- **Replace** es lo que usa Sync para mantener iguales los dispositivos. Toma de la copia sincronizada el registro del perfil, las preferencias, las sesiones, las imágenes y el sistema de diseño activo. Solo quita los elementos que otro dispositivo eliminó desde la última sincronización. Al restaurar una copia anterior, primero se guarda el dispositivo, después se deja igual que esa copia y se quita todo lo que no está en ella. [Sincronizar tus dispositivos](/info/sync.html) explica lo que ve una persona.

Una combinación trata cada tipo de datos así:

| Datos | Ya están en el destino | Solo están en el paquete |
|---|---|---|
| Sesiones (por posición) e imágenes subidas (por id) | Se conserva la copia guardada más recientemente, así que una copia de seguridad antigua nunca sobrescribe trabajo más reciente. Si las horas son iguales o desconocidas, se conserva la copia del destino. | Se añaden |
| Carpetas | Se conservan el nombre y la carpeta superior del destino, y la carpeta recibe los elementos del paquete que le faltan. Una sesión archivada en una carpeta del destino sigue archivada allí. | Se añaden |
| Favoritos (herramientas, recursos del catálogo y elementos de Projects) | Se combinan | Se añaden |
| Plantillas, plantillas de Projects y herramientas del usuario (por id) | Se conserva el registro del destino. | Se añaden |
| Entradas de Trash | Se conserva la entrada del destino. | Se añaden, para que un elemento que podía restaurarse en cualquiera de las instalaciones siga pudiendo restaurarse. Se omite una entrada cuya carpeta vuelve a estar en uso en el destino, o cuya posición en Trash ya usa el destino. |
| Otros campos del perfil (nombre, datos de contacto, idioma, indicadores de funciones, herramientas ocultas y otros ajustes) | Se conserva el valor del destino. | Se toman donde el campo del destino está vacío |
| Preferencias (`prefs.json`) | Se conserva el valor del destino. | Se escriben donde el destino no tiene ninguna |
| Design systems (por id) | El registro del paquete sustituye al del destino. | Se añaden. La opción activa del paquete se aplica solo cuando el destino no tiene un design system propio. |
| Historial de creaciones | La copia guardada más recientemente sigue siendo la actual, y la otra se conserva como borrador protegido. | Se añade |

**Las sesiones guardadas vuelven a enlazarse a sus imágenes automáticamente.** Las referencias a recursos se conservan por id. El puente vuelve a resolverlas después de restaurar las imágenes, porque las URL `blob:` no sobreviven a una recarga.

**Los registros del historial nunca cambian después de escribirse.** Volver a importar versiones de recursos e ID de operaciones no añade nada, y un ID que ya se usa para otros bytes u otro historial se rechaza, no se sobrescribe. Al volver a importar un recurso actual idéntico se conserva su versión, y un recurso actual modificado debe tener una versión distinta.

**El historial de creaciones tiene algunas reglas más.** Una creación cuyo espacio usa el destino para otra creación se añade como creación aparte, y una creación que está en la Papelera del destino se queda ahí. Un ID de punto de control que en el destino corresponde a otro contenido conserva el del destino. Un archivo que no supera sus propias comprobaciones detiene la importación antes de que cambie ningún perfil, sesión, recurso o preferencia, y repetir una importación idéntica no ocupa más espacio.

**El resumen informa de lo ocurrido.** Cada importación devuelve `profile`, `sessions`, `userAssets`, `prefs`, `skipped` y `failedAssets`.

- `failedAssets` cuenta los recursos subidos que no se pudieron restaurar, por ejemplo porque el almacenamiento del dispositivo está lleno.
- `skipped` cuenta las partes escritas por una versión más reciente que esta no ha reconocido. La aplicación muestra el número («… · N newer items skipped»).
- Con historial de archivos, el resumen añade `assetVersions`, `fileOperations`, `fileBatches` y `failedHistory`. Quedarse sin almacenamiento o un conflicto de ID inmutable puede causar una restauración parcial, y la aplicación pide entonces que se conserve la copia de seguridad de origen.
- Con historial de creaciones, añade `revisions` y `recoveryDrafts`, que solo cuentan lo que ha añadido esta importación, y `added`, `kept`, `replaced`, `copies` y `hidden`, que indican cómo se combinó cada creación. `skippedCheckpoints` cuenta los puntos de control cuyo ID corresponde a otro contenido en el destino, y `historyLeftOut` cuenta los puntos de control y borradores antiguos que no cabían en el espacio de historial del dispositivo.
- Una importación en modo Replace añade `removed` y `failedRemovals`.

La restauración no es una única transacción que abarque los almacenes de perfil, sesiones, recursos e historial. La sincronización en la nube **no** avanza su revisión aplicada tras una restauración parcial o no compatible, así que la copia sigue disponible para volver a intentarlo.

<!--i:eti-unlink-->
## Lo que no se transfiere

- **Las cachés del catálogo** (metadatos y blobs de recursos descargados, el índice de herramientas), que el destino vuelve a sincronizar.
- **Las herramientas y los recursos del catálogo**, que se da por hecho que están en el destino. Los tokens de marca, las fuentes y los logotipos que añadió la persona son recursos suyos y sí se incluyen.
- **Las URL `blob:` y de objetos**, que el puente vuelve a generar al cargar.
- **Los originales de las conversiones, los permisos de ejecución en curso y los secretos de acceso o de firma propios del equipo.** No son historial portátil. Un resultado guardado es una copia. No significa que se haya hecho una copia de seguridad del original.
- **El contador de secuencia de exportación**, el contador diario que da nombre a las descargas, en `localStorage` (`lolly-export-seq`). Queda fuera de `PREF_KEYS`, así que nunca está en un paquete.

El medidor de almacenamiento muestra la misma división. Saved sessions, My images y File results & versions se incluyen en un paquete. La caché de recursos, las vistas previas de herramientas y los elementos fijados para uso sin conexión se pueden reconstruir y no se transfieren.

![El medidor de almacenamiento que divide los datos de este dispositivo en categorías con nombre, con Saved sessions y My images contabilizados por separado de Asset cache, aquí en una instalación nueva donde todas las categorías siguen vacías](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=1440&height=1600&dpi=192&waitMs=2600&format=svg&css=%5Bdata-store-group%3Dmove%5D%2C.storage-actions%2C.store-selbar%7Bdisplay%3Anone%7D&cropSelector=.store-meter&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&dark=1&filename=ce-storage-categories)

<!--i:eti-building-->
## Datos de la organización con Lolly Work

Este paquete es la copia de seguridad de la biblioteca personal del dispositivo. No es una copia de seguridad de una instancia de **Lolly Work**. Ese servicio guarda las cuentas de la organización, las políticas de acceso, los proyectos compartidos, las versiones del catálogo, las aprobaciones, los trabajos de renderizado y los registros de auditoría. Vuelve a conectarte e inicia sesión para recuperar el acceso al trabajo compartido. Importar un paquete personal no da ese acceso.

Los operadores hacen copias de seguridad, conservan y borran los datos del servidor con las propias guías de Lolly Work: [Copia de seguridad y restauración](/info/work-operations.html#backup-and-restore) y [Almacenamiento y ciclo de vida de los datos de Lolly Work](/info/work-data-lifecycle.html). Borrar o exportar los datos de un dispositivo no realiza ninguna de esas operaciones en el servidor.

<!--i:eti-monitor-->
## Entre shells

`data-transfer.ts` lee y escribe solo a través del puente de capacidades (`host.profile`, `host.state`, `host.assets`) y de las preferencias compartidas de `localStorage`. El mismo módulo lee y escribe el contenedor común en la web y en las aplicaciones de escritorio y móviles, sobre IndexedDB o almacenamiento en el sistema de archivos. Las partes opcionales del historial aparecen solo donde su adaptador está disponible. La importación informa de las partes no compatibles como omitidas. La batería de pruebas sin interfaz gráfica comprueba las partes comunes con un puente en memoria, y las transacciones del historial también tienen pruebas en un navegador real.

Dos shells quedan fuera de esa garantía:

- La **CLI de una sola ejecución** no tiene nada que exportar: su estado está en memoria y dura una invocación.
- La **TUI** guarda su estado en `~/.lolly` (sesiones, carpetas, perfil). Su vista Profile escribe su propia copia de seguridad, más sencilla: un `saved-state/<slot>.json` por sesión más `profile.json` y `folders.json`, sin manifiesto, sin `formatVersion` ni `minReader` y sin mapa de integridad. Un lector de este formato rechaza ese archivo con «not a Lolly backup», aunque los nombres se parecen (`lolly-backup-<stamp>.zip`). Unificar los dos está pendiente.

<!--i:eti-clock-->
## Aún no portátil

Más adelante se pueden sumar nuevos tipos de datos portátiles como partes aditivas (un `formatVersion` nuevo, el mismo `minReader`). Los sistemas de diseño ya se incluyen así, como `design-systems.json` más sus recursos de usuario.

Hay dos nombres reservados para datos que todavía no están en un paquete:

- **`tokens.json`** contendría un documento de tokens de diseño [W3C DTCG](https://tr.designtokens.org/format/) con sus grupos, conjuntos y temas, el formato que [Penpot importa y exporta](https://help.penpot.app/user-guide/design-systems/design-tokens/). Los tokens de marca de una persona ya están en `assets.json` como el recurso `user/tokens/brand`, y los tokens de un sistema de diseño están en su registro.
- **`penpot/`** está reservado para un archivo de Penpot importado, o la parte de él que interesa a Lolly, mostrado como una herramienta.

<!--i:eti-history-->
## Partes del historial

Las dos partes del historial son opcionales y tienen sus propias versiones.

::: details Historial de creaciones (v3)
Las copias de seguridad manuales de una instalación web con historial de creaciones incluyen `revision-history.json`, con su propio esquema `{ version: 1, documents, revisions, recoveries }`. Tiene los ID conservados, las instantáneas canónicas de los inputs, las marcas de versión, las vistas previas en mapa de bits y los borradores separados de cada autor. Historial también guarda vistas previas SVG en el dispositivo. Esas quedan fuera del archivo, así que cualquier lector del formato lo acepta. Cuando el archivo no incluye la imagen actual de una sesión, la imagen va en la fila de la sesión en `sessions.json`, como la URL de datos de `thumb`, y al restaurar se devuelve al estado de esa sesión. Las versiones anteriores a la 1.2.2 se saltan esa fila, como todas las filas que incluye el archivo, y restauran la sesión sin la imagen. El adaptador del historial captura las sesiones actuales y sus últimas revisiones en una sola transacción de lectura, y `sessions.json` usa las mismas instantáneas para los lectores antiguos.

La restauración comprueba el SHA-256 y el número de bytes de la carga útil, las identidades únicas, las relaciones entre documentos y revisiones más recientes, la ascendencia, las marcas de tiempo, los tipos de vista previa y los límites antes de guardar el archivo en una única transacción. Pueden faltar referencias a revisiones padre compactadas. El trabajo actual existente nunca se sustituye sin avisar: cuando una creación está en ambos lados, el lado que no se conserva como actual se convierte en un borrador protegido.

El archivo tiene un límite de transferencia de 384 MiB. Los límites de almacenamiento se aplican sin truncar los puntos de control conservados. La exportación escribe `revision-history.json` y `sessions.json` por fragmentos, con los mismos bytes que da una sola llamada a `JSON.stringify`, así que el texto completo nunca está entero en memoria. Un archivo de historial que superaría el límite se descarta en cuanto lo supera, y a partir de ahí solo se cuenta su tamaño. El archivo se vuelve a crear entonces sin sus puntos de control automáticos más antiguos, que el resumen de la exportación cuenta como `checkpointsLeftOut`, o se rechaza.

Una shell sin esta capacidad restaura las sesiones ordinarias e informa de la parte del historial como omitida. El historial nativo del sistema de archivos sigue sin ser compatible hasta que su adaptador proporcione transacciones duraderas de historial. Los invitados en una colaboración privada no tienen historial duradero ni archivo de recuperación.

La sincronización de instantáneas personales deja fuera el historial de creaciones. Aplicar una instantánea a un documento local con historial conserva su estado de trabajo anterior como un borrador de recuperación separado e invalida el token de escritura de cualquier editor abierto. Sus puntos de control inmutables permanecen en el dispositivo. Esto protege el historial local durante la sustitución de una instantánea. No combina los historiales simultáneos de distintos dispositivos.

Las referencias históricas a recursos se conservan, pero el renderizado sigue resolviendo los recursos con la biblioteca que ya tiene el destino. Este archivo todavía no garantiza los bytes exactos de los recursos antiguos ni los renderizados antiguos de las herramientas. Los bytes de las versiones de recursos y de los resultados de archivos están en su propia parte de la copia de seguridad.
:::

::: details Versiones guardadas y resultados de archivos (v2)
La parte opcional del historial contiene `{ version: 2, assetVersions: [...], operations: [...], batches: [...] }`, y los lectores también aceptan la forma anterior, history-v1, sin lotes. Cada instantánea da el ID estable y la versión exacta del recurso, la hora en que se guardó, su longitud en bytes y su SHA-256 hexadecimal, además de un registro del recurso cuyo `_file` y cuyo `_credentialFile` opcional apuntan a partes binarias. Las operaciones incluyen los datos del archivo original, la petición, el informe, las marcas de tiempo y un `_file` de resultado opcional. No se incluyen los nombres de los sistemas de almacenamiento, los identificadores de OPFS ni los permisos de ejecución. Los lectores que solo conocen history v1 rechazan la nueva versión del historial antes de importar, así que la pertenencia a un lote nunca se pierde en silencio.

Los manifiestos de lote registran cada origen seleccionado antes de procesarlo, incluidos los archivos que nunca se leyeron, los miembros cancelados, los fallos al reservar espacio para el resultado y el trabajo interrumpido. Cada miembro tiene un ID de operación estable, la referencia y los datos de su origen, el nombre de salida pedido y un informe final. Un origen que no se leyó tiene datos declarados, no una huella inventada. La importación valida la identidad de cada miembro y que coincida con cualquier informe de operación incluido. Los informes de Lolly Batch siguen disponibles cuando se han eliminado resultados sueltos, pero un comprobante no significa que sus bytes de salida sigan guardados.

- **Validación primero.** Cada registro conocido del historial, informe y archivo referenciado se valida antes de que la importación escriba perfiles o recursos. La falta de bytes y las discrepancias de SHA-256 provocan un fallo incluso cuando el contenedor no tiene mapa de integridad. Las credenciales extraídas siguen siendo matrices de bytes, incluidas las importaciones de escritores anteriores que las serializaban como objetos con claves numéricas.
- **Trabajo en ejecución.** Las operaciones en ejecución se convierten en registros interrumpidos en la copia de seguridad, con un informe de fallo y sin resultado. La restauración nunca reinicia el trabajo en segundo plano ni importa un permiso temporal activo. Reintentar implica seleccionar de nuevo el archivo original, que se comprueba frente a su SHA-256 registrado cuando está disponible.
- **Almacenamiento.** Los resultados restaurados guardan sus bytes y metadatos juntos en IndexedDB. Los nuevos resultados ordinarios usan OPFS donde está disponible, con IndexedDB como alternativa. Una importación nunca sustituye una operación activa existente.
- **Límites de las copias de seguridad.** La exportación transmite estos bytes al archivo, pero la restauración sigue descomprimiendo una copia de seguridad entera en memoria, así que los límites se mantienen: **256 MiB de carga útil del historial**, **4 MiB de metadatos del historial**, como máximo **100 operaciones**, **100 lotes** y **2000 instantáneas**. La exportación rechaza explícitamente el historial incompleto o que supera el tamaño permitido y nunca lo omite sin avisar. Descarga las versiones y los resultados importantes uno a uno antes de eliminar copias locales más antiguas. Estos límites no garantizan un pico de memoria medido para teléfonos.
- **Cuotas locales.** El historial local de resultados tiene una cuota de 512 MiB y un límite de 100 registros. Las instantáneas de recursos tienen una cuota separada de 512 MiB y un máximo de 20 versiones históricas por recurso, y los bytes de credenciales extraídas cuentan para esa cuota. La restauración respeta estos límites y nunca elimina datos existentes del usuario sin avisar.
- **Metadatos de lotes.** Los metadatos locales de lotes tienen una cuota separada de 4 MiB, con un máximo de 100 manifiestos y 20 miembros por lote. Los miembros pendientes reservan capacidad de metadatos, con un límite de 32 KiB de informe por miembro. Es una cuota lógica, no una garantía de espacio en disco del navegador: un fallo real de cuota se muestra, y el informe en memoria sigue disponible para descargar. Reintentar un miembro de un lote crea un lote nuevo sin sobrescribir el informe anterior. Eliminar un registro de lote no elimina los bytes de resultados individuales ni los recursos de la biblioteca.
- **Resultados en la biblioteca.** Los resultados convertidos se pueden añadir a la biblioteca sin normalización ni recodificación, con los hashes de origen y salida y la relación con la operación adjuntos. Las adiciones repetidas reutilizan una copia sin cambios, y una copia editada nunca se sobrescribe. Las imágenes de trama pueden iniciar un nuevo documento de Lolly Design, que usa el ID actual del recurso de la biblioteca. Aplicar versiones fijadas exactas en todo el entorno de ejecución y la ruta de URL de Lolly Design es un trabajo aparte. Los resultados SVG, HTML, PDF y ZIP se conservan como recursos de archivo opacos, sin convertirlos en contenido interactivo o vectorial de confianza.
- **Dónde se muestra.** **Convert → Recent file operations** muestra el uso del historial, los informes, las descargas y el gestor de versiones, que también encuentra versiones anteriores de recursos eliminados de la biblioteca. Restaurar una instantánea crea una versión actual nueva y conserva la instantánea seleccionada. **Settings → Preferences → Storage** cuenta los resultados y las versiones por separado de las cachés desechables.
- **Limpieza.** La limpieza explícita de archivos temporales elimina solo los bytes sin referencias que pertenecen a operaciones. Los registros actuales protegen sus archivos, y los archivos recientes de OPFS tienen un periodo de gracia de una hora. Los resultados guardados y las instantáneas de recursos no se borran automáticamente.

Los lectores antiguos siguen aceptando el contenedor v2 (`minReader: 1`) y restauran las partes que reconocen, y cuentan como omitidas las partes del historial que no admiten. Recuperar el historial completo necesita un shell con el adaptador `fileHistory`, que es interno del shell y no una capacidad de `HostV1` para las herramientas. La restauración real entre dos dispositivos está cubierta por la comprobación local en Chromium. La recuperación en las aplicaciones instaladas de escritorio, iOS y Android todavía debe validarse por separado.
:::

<!--i:eti-code-->
## Referencia

- Módulo: `shells/web/src/data-transfer.ts` (`exportBackup`, `importBackup`, `BACKUP_FORMAT`, `BACKUP_FORMAT_VERSION`, `BACKUP_READER_VERSION`; la función de nombres `backupFilename()` es interna).
- Prueba de contrato: `tests/data-transfer.test.ts`, que cubre la ida y vuelta, la combinación, la integridad, la compatibilidad hacia delante y el control de compatibilidad del lector.
- Pruebas de contrato del historial: `tests/file-history-backup.test.ts`, `tests/file-batch-history.test.ts` y `tests/file-result-library.test.ts`. Aceptación en navegador: `tests/file-history.browser.test.ts`, `tests/file-batch-history.browser.test.ts` y `tests/file-result-reuse.browser.test.ts`.
- Superficie del puente utilizada: `host.profile`, `host.state` y `host.assets`; consulta [API del host](/info/host-api.html).
