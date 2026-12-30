# Cómo funciona Lolly

Una herramienta de Lolly tiene las reglas de un tipo de archivo: la composición, la tipografía, los colores y qué partes pueden cambiar los demás. Tú, un compañero, un script o un agente de IA rellenáis los campos, y cada archivo sigue esas reglas.

<!--i:eti-repeat-->
## Una herramienta, tus reglas, muchos archivos

Configura la herramienta una vez. Cada archivo tiene después la misma tipografía, el mismo color y el mismo espaciado, desde una sola tarjeta hasta una hoja de cálculo con filas en una docena de idiomas.

![La herramienta Wordmark con Form escrito en el cuadro de texto y el logotipo rosa terminado junto a los controles](/info/shots/aud-rules-in-the-tool.svg)

Quien crea el archivo número cien solo escribe el texto, así que hay menos que revisar.

<!--i:eti-users-->
## Quién usa una herramienta

Tres roles de una organización trabajan en una misma tarjeta de campaña.

![Un diseñador fija las reglas una vez en una herramienta; un desarrollador la ejecuta desde un script y cualquiera puede rellenar sus campos; ambos crean archivos terminados](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Un diseñador fija las reglas.** Compone la tarjeta en Lolly Design con la tipografía y los colores de la marca y elige qué campos quedan abiertos. Lo hace una sola vez.
- <!--i:code--> **Un desarrollador la lleva a gran escala.** La misma herramienta se ejecuta cada noche en un script desde la línea de comandos. Cada mañana hay un gráfico actualizado o una versión en otro idioma.
- <!--i:people--> **Cualquiera la rellena.** Un comercial en un avión, sin red ni formación en diseño, abre la herramienta y crea la tarjeta para la reunión de mañana.
:::

El gráfico actualizado del desarrollador es un renderizado como este, creado a partir de una cadena de datos y unos pocos ajustes:

![Un gráfico de áreas apiladas con título, sus tres series en franjas de una paleta fría, ejes y leyenda](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Cuatro caminos para crear un archivo

Todos los caminos ejecutan el mismo motor con la misma herramienta, así que el archivo que crea un script coincide con el que ves en la vista previa de la aplicación.

Cada control que ves aquí abajo se generó a partir de una entrada declarada en `tool.json`. Tú escribes la línea del manifiesto, el host dibuja el widget, y ese mismo modelo alimenta la CLI y la URL.

- <!--i:people--> **En la aplicación, de uno en uno.** Abre una herramienta, rellena los campos y pulsa **Exportar**. [Haz tu primer archivo](/info/make-something.html) te guía paso a paso.
- <!--i:layers--> **En la aplicación, muchos a la vez.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) toma una tabla pegada o importada y crea un archivo terminado por fila.
- <!--i:cpu--> **Desde un script o un agente de IA.** La [CLI](/info/cli.html) ejecuta una herramienta sin interfaz gráfica, y el [servidor MCP](/info/mcp.html) permite que un agente descubra y ejecute herramientas. El enlace a una herramienta incluye sus datos.
- <!--i:server--> **Con el servidor de tu organización.** [Lolly Work](/info/organisation.html) renderiza en el servidor con el inicio de sesión y la política de herramientas de tu organización, conserva los trabajos que puede reanudar y guarda el resultado para su descarga o para una entrega aprobada.

El camino que puede seguir una tarea depende de los formatos de la herramienta y de las capacidades del entorno donde se ejecuta. Algunos formatos necesitan un navegador, así que la línea de comandos los pasa a una capa de navegador. [Renderizar con la CLI](/info/cli-rendering.html) enumera dónde se renderiza cada formato.

<!--i:eti-monitor-->
## Qué se ejecuta dónde

La creación, la edición y la exportación se ejecutan en tu dispositivo, sin cuenta. Una función que necesita un servidor, como Sync o enviar un archivo a un servicio conectado, solo se conecta cuando la usas. Con Lolly Work, los proyectos compartidos, la edición de equipo en vivo, las aprobaciones y las tareas de servidor usan el servidor de tu organización. [Qué se ejecuta dónde](/info/compare.html#what-runs-where) compara ambas partes.

<!--i:eti-graduation-cap-->
## Qué leer después

- [Crea tu primer archivo](/info/make-something.html), para probarlo ahora.
- [Empezar](/info/quickstart.html), para incorporar tu propio design system.
- [Automatizar](/info/builders.html), para la línea de comandos, los enlaces y los agentes.
- [Arquitectura de Lolly](/info/overview.html), para colaboradores: el motor, las interfaces y las reglas que los mantienen unidos.
