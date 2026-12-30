# Lolly y Penpot

Penpot sirve para diseñar interfaces y prototipos, y Lolly para crear archivos terminados a partir de un diseño. Ambos son de código abierto y leen los mismos tokens de diseño, así que un equipo puede usarlos juntos.

_Última comprobación: 28 de septiembre de 2026._

<!--i:eti-award-->
## Lo que Penpot hace mejor

[Penpot](https://penpot.app/) ofrece diseño de interfaces, componentes, diseños flexibles, prototipos interactivos e inspección para desarrolladores, con edición en tiempo real y cursores en vivo. Ofrece despliegues alojados y autoalojados, con [opciones de instalación en Docker y Kubernetes](https://help.penpot.app/technical-guide/getting-started/). Para diseñar una aplicación, Penpot es la herramienta.

<!--i:eti-blend-->
## Dónde coinciden

Los [tokens de diseño de Penpot](https://help.penpot.app/user-guide/design-systems/design-tokens/) usan el formato DTCG, que Lolly también lee, así que los colores, la tipografía y otros valores de tokens pasan de uno a otro. [Importar un diseño](/info/design-import.html) de Lolly abre una exportación `.penpot` como diseño editable y **Send to Penpot** en Lolly devuelve un diseño como archivo `.penpot`. Lolly también mantiene el [plugin Lolly Export para Penpot](https://github.com/lolly-tools/lolly-plugins-penpot-export), que usa el motor de Lolly para añadir Content Credentials en el dispositivo si así lo eliges.

<!--i:eti-lolly-->
## Cómo hace Lolly las tareas que comparten

El lienzo de Lolly Design crea recursos editables y puede convertir un diseño en una [herramienta con reglas](/info/create-a-tool.html). La misma herramienta renderiza en el navegador, la aplicación de escritorio o la CLI y crea variantes a partir de datos. Lolly independiente renderiza y firma en el dispositivo, sin cuenta ni servidor. Una [colaboración privada](/info/collaborate.html) empareja dos dispositivos directamente.

<!--i:eti-building-->
## Con una organización

Lolly Work añade inicio de sesión único, aprovisionamiento SCIM, catálogos y proyectos compartidos, roles, aprobaciones, registros de auditoría, colaboraciones de trabajo y renderizado en servidor. Ambos repositorios usan MPL-2.0 y una organización puede ejecutar ambos. [Qué se ejecuta dónde](/info/compare.html#what-runs-where) presenta las dos partes una junto a la otra.

Puedes usar ambos: Penpot para el diseño de interfaces y los prototipos, Lolly para archivos repetibles.

Penpot es una marca comercial de su titular. Esta página describe dónde coinciden los dos productos y no está afiliada a Penpot.
