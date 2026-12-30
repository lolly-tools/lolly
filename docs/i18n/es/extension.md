# Extensión del navegador

Una página web no puede leer los píxeles de otro sitio web. En un navegador basado en Chromium (Chrome, Edge, Brave, Arc u Opera, a partir de Chrome 111), la extensión gratuita **Lolly URL Screenshot** permite que la aplicación web de Lolly haga capturas de una página con el mismo método que usa la aplicación de escritorio. Con la extensión instalada:

- **[Lolly URL Screenshot](/t/url-shot)** guarda la página que compusiste como archivo;
- una dirección web pegada en un espacio para imágenes se puede convertir en una captura de esa página, con **Screenshot this page**;
- el origen **Website** de [Lolly Design System Setup](/info/brand-studio.html) puede leer una página para iniciar un design system.

Apruebas cada solicitud, y la aplicación de escritorio hace los mismos trabajos sin la extensión.

<!--i:eti-checklist-->
## Antes de instalar

Sin la extensión, **Lolly URL Screenshot** sigue abriéndose y puedes componer una captura. Una nota encima de los controles de la herramienta explica qué falta.

![La nota de la herramienta URL Screenshot que ofrece la extensión, mostrada cuando la captura a archivo no tiene un host donde ejecutarse](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Todos los controles funcionan sin la extensión: la URL de destino, la profundidad de desplazamiento, el tiempo de espera para estabilizar la página, los márgenes de recorte y el cambio de color. Solo la captura necesita la extensión.

![Los controles de Lolly URL Screenshot con una URL de destino, profundidad de desplazamiento, tiempo de espera para estabilizar la página y márgenes de recorte, todos utilizables antes de tener la extensión](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Instalar

**Cárgala tú (desarrolladores).** El código fuente de la extensión está en el repositorio, en `shells/chrome-extension/`. El paso de empaquetado crea el paquete de producción a partir de esa carpeta. Ese paquete funciona con Lolly en `https://lolly.tools` y en cualquier [dirección de espacio de trabajo que añadas](#use-the-extension-with-your-own-lolly).

1. Ejecuta `pnpm run pack:chrome-extension`. Crea el paquete en `dist/chrome-extension/`.
2. Abre `chrome://extensions`.
3. Activa **Developer mode** (arriba a la derecha).
4. Haz clic en **Load unpacked** y elige la carpeta `dist/chrome-extension/`.
5. Recarga la pestaña de Lolly. Lolly detecta la extensión cuando se carga la página, y el aviso "Get the extension" desaparece. **Lolly URL Screenshot** (en Utilities) ya puede guardar capturas en un archivo y funciona en modo Lolly Batch.

::: details Para un servidor de desarrollo local o la carpeta de código fuente
Para un servidor de desarrollo local, ejecuta `pnpm run pack:chrome-extension:dev` y carga `dist/chrome-extension-dev` en su lugar. Ese paquete también acepta `http://localhost:5173` y lleva **Development** en su nombre.

Cargar la propia carpeta `shells/chrome-extension/` también funciona para capturas PNG. Esa carpeta no tiene el recorrido de la página, que se incorpora en el paso de empaquetado. Un SVG de esa carpeta contiene una captura, no formas.
:::

<!--i:eti-link-->
## Usa la extensión con tu propio Lolly

Si tu organización tiene su propio Lolly, como `https://brand.example.com`, añade esa dirección una vez. Necesitas la versión 0.6.0 o posterior de la extensión.

1. Abre el Lolly de tu organización en una pestaña.
2. Haz clic en el botón **Lolly URL Screenshot** de la barra de herramientas del navegador. La página **Lolly workspaces** se abre con la dirección ya rellenada.
3. Pulsa **Add workspace**. Chrome pregunta si la extensión puede acceder a ese sitio. Elige **Allow**.
4. Recarga la pestaña de Lolly.

Una dirección es exacta: `https://brand.example.com` no incluye un subdominio ni otro puerto. Usa una dirección `https://`. Una dirección `http://` solo funciona con un servidor en tu propio ordenador, como `http://localhost:8787`.

Añadir una dirección permite que ese sitio haga solicitudes. Cada solicitud sigue abriendo la ventana de aprobación y necesita su propio **Approve once**. Pulsa **Quitar** en la misma página para que una dirección deje de poder hacerlas. Al mismo tiempo se retira el acceso de Chrome a ese sitio.

<!--i:eti-user-check-->
## Qué ocurre cuando Lolly hace una solicitud

![La pestaña de Lolly solicita una página y pulsas Approve once en la ventana de aprobación de la extensión. Se abre una pestaña en segundo plano, lee la página y se cierra. Después, la pestaña de Lolly recibe el resultado.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly lo pide.** Un pequeño script permite a Lolly detectar la extensión, así que una captura o la lectura de una página puede empezar sin más configuración.
2. **Tú lo apruebas.** La extensión abre su propia ventana **Approve page request**. Muestra el sitio que lo pide, si quiere una captura o el contenido de la página y la dirección de la página. No se lee nada hasta que pulsas **Approve once**. **Cancelar**, o cerrar la ventana, termina la petición.
3. **Chrome pregunta una vez por sitio.** La primera vez que apruebas una petición para un sitio, Chrome también pregunta si la extensión puede acceder a ese sitio. Chrome conserva ese acceso cuando lo permites, pero cada petición posterior necesita su propio **Approve once**.
4. **La página se lee en una pestaña en segundo plano.** La extensión abre la página en una pestaña en segundo plano, la captura con el DevTools Protocol (el mismo `Page.captureScreenshot` que usa la aplicación de escritorio), cierra la pestaña y devuelve el resultado a la pestaña de Lolly que lo pidió.

::: details Cómo funciona una captura SVG
Para un **SVG**, la extensión recorre la página en vez de hacer una foto de la pantalla. Un script incluido en la extensión lee la disposición de la página en la pestaña en segundo plano y la convierte en formas y texto en contornos. El archivo sigue nítido a cualquier tamaño y todas las partes siguen siendo editables. Las imágenes de la página siguen siendo imágenes. Lo que la página dibuja con un lienzo, un vídeo o un efecto que SVG no puede expresar se copia de una captura del mismo momento. Lolly compara el resultado con esa captura. Cuando los dos difieren demasiado, el SVG contiene la captura.

Para contornear el texto con la tipografía de la propia página, la extensión entrega a Lolly los archivos de fuentes que cargó la página. Chrome no guarda los bytes de una fuente donde una extensión pueda leerlos, así que la extensión vuelve a solicitar cada fuente a la página. Tu navegador suele responder desde su caché, y la política de seguridad de la propia página sigue aplicándose a esa solicitud.
:::

Una aprobación cubre una solicitud y caduca a los 30 segundos. Solo puede haber una solicitud en espera o en ejecución a la vez, y una solicitud aprobada se detiene a los 55 segundos. Si la página de Lolly se cierra o cambia, o la página de destino se traslada a otro sitio, la solicitud se cancela.

::: warning Las capturas usan tu sesión del navegador
La página se carga con tu sesión del navegador, así que una página en la que hayas iniciado sesión puede mostrar información privada en el resultado.
:::

La captura se ejecuta en tu navegador, en tu red, así que `localhost` y los sitios internos funcionan. La captura no se sube. El único tráfico de red es el de tu navegador al cargar la página que pediste y, para un SVG, los archivos de fuentes de esa página por segunda vez.

Mientras se ejecuta una captura, puedes ver brevemente un aviso *"…started debugging this browser"* en la pestaña temporal. El aviso procede de DevTools Protocol y desaparece cuando termina la captura.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Leer un sitio para Lolly Design System Setup

El origen **Website** de Lolly Design System Setup inicia un design system a partir de un sitio que ya tienes. En un navegador Chromium, la extensión lee la página. En la aplicación de escritorio, la propia aplicación obtiene la página. En un navegador sin extensión, no se ofrece la tarjeta Website.

- **Una dirección, una página.** Tras tu aprobación, la extensión abre la página en el mismo tipo de pestaña en segundo plano, lee el marcado renderizado, el texto de las hojas de estilo y algunas imágenes de iconos y logotipos y después cierra la pestaña. La extensión no sigue enlaces ni rastrea el sitio.
- **Las hojas de estilo alojadas en otro lugar** (una CDN o un servicio de fuentes) también se obtienen, porque contienen los colores y la tipografía de la página. Las solicitudes entre orígenes no incluyen tus cookies. Las solicitudes al mismo origen usan tus cookies, como lo haría la página.
- **Todo tiene límites**, con un máximo de hojas de estilo, imágenes y bytes, así que una página hostil o que funciona a medias devuelve material parcial en lugar de quedarse bloqueada.
- **El análisis se realiza en tu dispositivo.** Los bytes vuelven directamente a la pestaña de Lolly que los solicitó, que los convierte en colores, tipografía y logotipos.

Pegar una dirección solo rellena el campo. No se lee nada hasta que inicies la lectura y pulses **Approve once**.

<!--i:eti-lock-->
## Permisos

El `manifest.json` de la extensión enumera cuatro permisos, además del acceso a los sitios, que pide de uno en uno. Define `minimum_chrome_version: 111`, y la versión actual es la 0.6.0.

| Permiso | Para qué sirve | Cuándo se concede |
|---|---|---|
| `debugger` | Controla la pestaña en segundo plano mediante el DevTools Protocol, que hace la captura y, para un SVG, recorre la página. | Al instalar |
| `tabs` | Abre la pestaña temporal en segundo plano y la cierra después, y comprueba que ni la página de Lolly ni la página de destino hayan cambiado de dirección desde que diste tu aprobación. | Al instalar |
| `scripting` | Ejecuta el lector de una sola página dentro del sitio que indicaste, para la fuente Website, y permite que la extensión responda a Lolly en las direcciones de espacio de trabajo que añades. | Al instalar |
| `storage` | Anota el ID de una pestaña que abrió, solo en el almacenamiento de sesión, para que la pestaña se cierre aunque el navegador suspenda la extensión a mitad de lectura. Se borra en el siguiente arranque. También guarda las direcciones de espacio de trabajo que añades, solo en este dispositivo. | Al instalar |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Acceso a sitios, que no se concede al instalar. Cuando pulsas **Approve once**, la extensión pide a Chrome acceso al único sitio de esa solicitud. Al añadir un espacio de trabajo se pide acceso a esa dirección. | La primera vez que apruebas una solicitud para ese sitio o añades ese espacio de trabajo, después de que Chrome te pregunte |

La extensión solo lee la página que apruebas. No lee ni envía tus datos de navegación.

<!--i:eti-help-->
## Resolución de problemas

- **¿Sigues viendo «Get the extension»?** Recarga la pestaña de Lolly.
- **¿No ocurre nada en este sitio?** La extensión funciona en `https://lolly.tools` y en las direcciones de espacio de trabajo que añadiste. Con un Lolly autoalojado, [añade su dirección](#use-the-extension-with-your-own-lolly) y recarga la pestaña. El paquete de desarrollo también acepta `http://localhost:5173`.
- **¿Falla una captura?** Comprueba que se puede acceder a la URL y que empieza por `http://` o `https://`. Algunas páginas bloquean la captura automática. Si pulsaste **Cancelar**, cerraste la ventana de aprobación o esperaste más de 30 segundos, inicia la captura de nuevo.
