# Preguntas y respuestas

Preguntas frecuentes, renderizadas como el acordeón de `/info/start/faq.html`.

**Cómo mantenerlo:** cada encabezado `##` de abajo es una pregunta. Todo lo que hay bajo el encabezado,
hasta el siguiente `##`, es la respuesta. Las respuestas usan el markdown ligero del sitio:
separa los párrafos con una línea en blanco. Añade, elimina o reordena preguntas aquí y
vuelve a ejecutar `pnpm run build:info` (o `pnpm run dev:web`).
La compilación ignora todo lo anterior al primer `##` (este título y estas notas).

El orden es el de alguien que llega por primera vez: primero la trampa, luego tus archivos, después obtener
y ejecutar Lolly, luego las organizaciones y después cómo se hizo. El ancla de cada pregunta
se genera a partir de la pregunta en inglés en la misma posición, así que una traducción conserva
el orden del inglés.

## ¿Por qué es gratis? ¿Dónde está la trampa?

**Creamos Lolly para nosotros mismos.** SUSE necesitaba miles de archivos que respetaran su marca, hechos sin entregar nada a servicios externos. Así que creamos una herramienta que lo hace todo en el dispositivo y la publicamos como código abierto, como todo lo demás que hacemos. Seguimos manteniéndola porque la usamos a diario. **No hay ninguna obligación:** todo lo que hay aquí funciona con o sin nosotros.

Cada versión publicada conserva su licencia de código abierto, así que nadie puede quitarte una copia que ya usas.

## ¿Cuánto mantiene SUSE en privado? (o cuándo cambiarán las reglas por sorpresa)

El motor, las aplicaciones, los esquemas y las herramientas generales son de código abierto. SUSE mantiene en privado sus marcas registradas, sus herramientas de marca y el trabajo que conecta Lolly con sus propios sistemas informáticos.

Cuando otra empresa cerró el código fuente de su Linux empresarial en 2023, SUSE cofundó [OpenELA](https://openela.org) para mantener abierto ese código.

## ¿Por qué el nombre "Lolly Tools"?

En Australia, Nueva Zelanda y Gran Bretaña, un «lolly» es un caramelo. Una herramienta espera a que la uses, y Lolly no se ejecuta ni te observa entre un uso y otro.

## ¿Por qué todo es verde?

lolly.tools se abre con [Lolly Demo](/info/lolly-demo.html), un sistema de diseño de ejemplo cuyo color principal es el verde. Elige otra [combinación de color](/info/colourways.html) o cambia a tu propio sistema de diseño en [Ajustes → Sistemas de diseño](/#/settings?focus=design-systems-section).

## ¿Puedo usar mi propia marca?

Sí. **Lolly Design System Setup** (`#/start`) crea un sistema de diseño a partir de un color, un archivo de tokens de diseño o un diseño terminado. Todas las herramientas usan después ese sistema de diseño. [Añade tu marca](/info/quickstart.html#put-your-brand-in) muestra los pasos.

Un sistema de diseño de tu organización lleva un candado y es de solo lectura. Haz una copia editable para cambiarlo.

## ¿Dónde está lo que hice ayer?

- **Pulsaste Guardar o Guardar como:** abre **Proyectos** en la pantalla de inicio, en el mismo navegador o aplicación.
- **Solo pulsaste Descargar:** mira en tu carpeta de descargas y después en **Recursos**.

[Encontrar y recuperar tu trabajo](/info/find-your-work.html) cubre todos los casos.

## Cerré la pestaña. ¿He perdido mi trabajo?

El trabajo guardado está en **Proyectos**. Algunas herramientas [guardan mientras trabajas](/info/find-your-work.html#which-tools-save-as-you-work), y su trabajo sin guardar también está en **Proyectos**. En las demás, el trabajo sin guardar se pierde al cerrar la pestaña, así que pulsa antes **Guardar como**.

## ¿Cómo cambio el idioma?

Abre el menú de la esquina superior de la pantalla de inicio y elige **Idioma**. Lolly tiene 27. Estas guías tienen su propio botón de idioma junto al cuadro de búsqueda.

## ¿Cómo quito el fondo de una foto?

Añade la foto a **Recursos**, ábrela y elige **Eliminar fondo…**. Lolly guarda una copia recortada, y la foto se queda en tu dispositivo. Para un fondo liso, elige **Clave de color**. Ese método no necesita ninguna descarga.

## ¿Puedo compartir mi trabajo como archivo en lugar de un enlace?

Sí. Elige un archivo **.lolly** en el diálogo para compartir cuando la pieza tiene fotos tuyas o mucho texto. Un solo archivo tiene el diseño, sus imágenes y, si quieres, la herramienta.

Tu nombre se incluye solo si tu perfil lo permite. Las ilustraciones con licencia se dejan fuera salvo que las incluyas tú. [Compartir tu trabajo](/info/using.html#sharing-your-work) explica cada opción.

## ¿Para qué sirven los datos de mi perfil?

Rellenan las herramientas que los piden, como el nombre de una acreditación. Se quedan en tu dispositivo y no aparecen en tus archivos salvo que actives esa opción. [Privacidad](/info/privacy.html) enumera lo que envían Sync y Lolly Work.

## ¿Cómo consigo las aplicaciones móviles o de escritorio?

[Lolly en tu dispositivo](/info/install.html) tiene una guía y una descarga para cada teléfono, tableta y ordenador.

Tu organización también puede compilar su propia copia de la aplicación: consulta la [Guía de compilación](/info/build-guide.html).

## Lolly dice que necesita WebGPU. ¿Qué puedo hacer?

Lolly dibuja con WebGPU, una función gráfica de los navegadores actuales. Prueba esto en orden:

1. Actualiza tu navegador.
2. Activa la aceleración gráfica o por hardware en los ajustes del navegador y reinícialo.
3. Usa un [navegador probado](/info/supported-environments.html).
4. En un Mac, iPhone o iPad, [instala la aplicación](/info/install.html).

## ¿Puede Lolly editar y renderizar mis archivos de Figma, Penpot, Illustrator o InDesign?

Sí. En **Lolly Design**, elige **Importar un diseño** y selecciona el archivo: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** o **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, un documento de Affinity o **cualquier SVG**. No necesitas cuenta, plugin ni licencia de una aplicación de diseño.

El texto sigue siendo editable y las imágenes pasan a tu biblioteca. [Importar un diseño](/info/design-import.html) enumera lo que se importa de cada aplicación.

## ¿Pueden dos personas trabajar en el mismo diseño sin internet?

Sí, en la misma red, incluido el punto de acceso de un teléfono. Una persona comparte una invitación como enlace, código QR o código corto, y la otra la acepta. Para personas en redes distintas, usa Lolly Work. Consulta [Trabajar juntos](/info/collaborate.html).

## ¿Cómo activo o desactivo una función?

Abre [Ajustes → Opciones adicionales](/#/settings?focus=feature-flags-section) y usa los interruptores. Tu organización puede fijar algunos por ti, y esos llevan una etiqueta.

## ¿Qué diferencia a las utilidades de las herramientas?

Una herramienta crea algo nuevo. Una utilidad hace una tarea con un archivo que ya tienes, como comprimir un PDF, convertir una foto o eliminar datos ocultos. Tu archivo se queda en tu dispositivo, así que un contrato o una foto familiar no acaba en un sitio web que no conoces. [Mira las utilidades](/info/utilities.html).

![La pestaña Utilidades, con tarjetas de Lolly Compare, Lolly Convert, Preparar para compartir y Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## ¿Puede nuestra organización usar SSO, proyectos compartidos y aprobaciones?

Sí, con **Lolly Work**, un servidor de código abierto que gestiona tu organización. Añade inicio de sesión único, proyectos y recursos compartidos, aprobaciones y registros de auditoría.

Si tu organización ya tiene Lolly Work, lee [Usar Lolly en tu organización](/info/organisation.html). Para instalar un servidor, empieza por [Desplegar Lolly Work](/info/work-deployment.html).

## ¿Qué dificultades puedo esperar al adoptar Lolly?

Cambiar la forma de trabajar de un equipo lleva más tiempo que la instalación. Alguien tiene que configurar el sistema de diseño y las primeras plantillas. Empieza por una pieza que tu equipo haga a menudo y compara la versión antigua con la nueva.

[Adopción y gobernanza](/info/adoption-governance.html) cubre los roles, los proyectos piloto y qué medir.

## ¿Se programó Lolly mediante "vibe coding"?

Lolly lo han creado juntos personas y modelos de IA. Una persona ideó la arquitectura, revisó el código y llevó la dirección de arte. Varios modelos de distintas empresas ayudaron con el código, la investigación y, en muchos sitios, el contenido.

Un aviso de seguridad de gravedad alta o crítica en las dependencias de Lolly bloquea una versión. Una excepción necesita aprobación y un motivo por escrito. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) enumera las actuales y explica cómo informar de una vulnerabilidad.

La compilación también rechaza expresiones que parecen escritas por una máquina en los comentarios del código, la aplicación y esta documentación, para que el texto sea sencillo. Un efecto secundario es que a un detector le puede costar más distinguir qué texto escribió un modelo. No era nuestra intención.

**Declaración de uso de IA generativa:**

- **Código escrito por LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (esta lista puede ampliarse)
- **Exploración con LLM:** Gemini 3.1, Fable, Codex Astra
- **Documentación:** Sonnet 5
- **Bibliotecas de código abierto:** Sus respectivos autores, indicados en la SBOM, los comentarios y las cabeceras de los archivos

Esta lista no incluye los modelos incorporados a Lolly.

**Aportaciones humanas:**
- **Ideación, revisión y comentarios:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, la Penpot Community, Tim Hildred (lista no exhaustiva)
- **Arquitectura, dirección de arte & limpieza de contenido basura:** Andy Fitzsimon

## ¿Dónde están las herramientas con la marca SUSE?

Están en un repositorio privado, porque contienen las marcas registradas de SUSE. Una copia pública de Lolly tiene las herramientas generales y un sistema de diseño en blanco para que lo rellenes.

## ¿De qué sabor es ese logotipo de Lolly?

Lima, menta o manzana, según a quién preguntes.

## ¿Qué entiende Lolly por soberanía del contenido?

Tú controlas cómo se crea, se guarda y se mueve tu contenido, y por qué sistemas pasa. [Soberanía del contenido](/info/content-sovereignty.html) explica cada control y sus límites.

## ¿Podemos conservar nuestro DAM actual?

Sí. Un DAM compatible puede seguir siendo la fuente de referencia mientras Lolly Work conecta los recursos seleccionados con las herramientas de Lolly. El acceso a las fuentes, las ediciones permitidas, los derechos de uso y la aprobación del resultado final son decisiones independientes. [Usar Lolly con tu DAM actual](/info/use-with-dam.html) explica cómo se organiza, y [la experiencia de SUSE con Brandfolder](/info/suse-brandfolder.html) documenta su uso satisfactorio durante la adopción.
