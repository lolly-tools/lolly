# Lolly y los portales de marca

Puedes usar Lolly con el portal de marca que ya tiene tu organización, como Bynder, Frontify, Marq o Brandfolder. El portal guarda los recursos aprobados y las personas crean los archivos nuevos en Lolly. Lolly Work añade inicio de sesión, revisión y reglas en tu propio servidor.

_Posicionamiento actualizado: 31 de octubre de 2026. Ejemplo de capacidad del proveedor comprobado: 28 de septiembre de 2026._

<!--i:eti-folder-shared-->
## Mantener tu portal actual

Un DAM existente puede seguir siendo la fuente de referencia. Los conectores de catálogo de Lolly Work hacen que una parte seleccionada de su biblioteca esté disponible en Lolly, donde las personas crean archivos nuevos según las reglas de la organización. Las restricciones de origen que admite el DAM y las reglas de exposición de Lolly Work rigen el acceso. La revisión del resultado final es una decisión aparte.

[Usar Lolly con tu DAM actual](/info/use-with-dam.html) explica las responsabilidades y los límites. [La experiencia de SUSE con Brandfolder](/info/suse-brandfolder.html) recoge una integración satisfactoria que apoyó la gestión del cambio por parte de los administradores antes de una migración planificada.

El propósito de Lolly es la [soberanía del contenido](/info/content-sovereignty.html), incluido el control sobre la producción y la libertad para elegir sistemas. Su propia biblioteca y sus aprobaciones sirven a las organizaciones que eligen gestionar esas capacidades por su cuenta. [Lolly para proveedores de DAM y socios de implementación](/info/dam-partners.html) describe cómo el flujo de trabajo conectado puede aportar valor a un sistema de referencia existente.

<!--i:eti-award-->
## Lo que un portal consolidado hace mejor

Los portales consolidados ofrecen alojamiento gestionado, soporte y amplios flujos de gestión de recursos. [El DAM empresarial de Frontify](https://www.frontify.com/en/solution/enterprise-digital-asset-management) combina búsqueda de recursos, controles de acceso, flujos de aprobación y distribución. El conjunto de Lolly es más reciente. Sus cadenas de aprobación son secuenciales y no pueden ramificarse arbitrariamente. [Estado y hoja de ruta de Lolly Work](/info/work-status.html) recoge sus límites de despliegue.

<!--i:eti-blend-->
## Dónde coinciden

Ambos cubren recursos aprobados, plantillas bloqueadas, control de acceso, revisión y distribución. Lolly crea los archivos. Las plantillas, los tokens de diseño y las entradas permitidas definen qué puede cambiar una persona, y el renderizado puede quedarse en su dispositivo. Lolly Work añade identidad, almacenamiento compartido, políticas, aprobaciones e informes en infraestructura que controla la organización.

![El design system activo en Settings, mostrado como una portada y páginas: los colores, la tipografía y los logotipos con los que dibuja cada herramienta](/info/shots/dashboard-brand.svg)

<!--i:eti-lolly-->
## Qué ofrecen Lolly y Lolly Work

| Necesidad | Lolly + Lolly Work |
|---|---|
| Inicio de sesión y aprovisionamiento | Inicio de sesión único OIDC, varios proveedores de identidad, aprovisionamiento de usuarios y pertenencia a grupos con SCIM 2.0 y desactivación de cuentas que revoca las sesiones existentes. Un proveedor de identidad que solo admita SAML puede conectarse mediante un puente OIDC como Keycloak. |
| Plantillas aprobadas | Lolly define las entradas editables de la plantilla; Lolly Work aplica visibilidad por grupos y políticas de entradas que bloquean valores, restringen opciones u ocultan controles. |
| Biblioteca de recursos compartida | Archivos subidos propiedad de la instancia, colecciones, metadatos personalizados y catálogos con control de acceso, además de conectores que leen bibliotecas existentes de DAM y almacenamiento. |
| Revisión | Pasos de aprobación ordenados, grupos de aprobadores elegibles, reglas de cuórum y separación de funciones; la revisión puede regir los envíos al catálogo y la entrega a destinos de la organización. |
| Historial y disponibilidad de recursos | Versiones y restauración para recursos propiedad de la instancia, conservación y retenciones, disponibilidad programada, caducidad y revocación. Los proveedores conectados conservan su propio historial de origen. |
| Licencias y créditos | Lolly registra la licencia de cada fuente que usa un archivo y prepara los créditos que debe incluir; [Derechos y créditos de las obras](/info/creative-rights.html) explica qué registra y dónde se escriben los créditos. No obtiene autorizaciones de derechos. |
| Informes | Recuentos de uso y descarga de recursos, actividad de herramientas y exportaciones, paneles y un registro de auditoría. La atribución de uso sigue la política de telemetría del despliegue; el ajuste de atribución predeterminado requiere consentimiento. |
| Distribución | Enlaces con caducidad y revocables, colecciones compartidas, acceso de invitados y entrega a destinos configurados de la organización. |
| Una página de marca pública | Lolly escribe una [página de marca](/info/brand-page.html) estática, desde Lolly Design System Setup o la línea de comandos: logotipos, colores, tipografía, reglas y ejemplos para personas, con tokens, `DESIGN.md` y habilidades para agentes. Tú alojas la carpeta o un administrador activa el [alojamiento de páginas de marca](/info/work-design-system-administration.html#host-a-brand-page) en Lolly Work, que está desactivado de forma predeterminada. |

[Catálogo y contenido](/info/work-catalog.html), [Aprobaciones](/info/work-approvals.html) y [Políticas y gobernanza](/info/work-governance.html) describen estas funciones y su configuración.

<!--i:eti-checklist-->
## Evalúa el flujo de trabajo combinado

Usa [la secuencia de producción de tarjetas de eventos](/info/dam-production.html) para probar el acceso a las fuentes, las ediciones permitidas, la revisión del resultado y la entrega con tu propia biblioteca. [Qué se ejecuta dónde](/info/compare.html#what-runs-where) enumera los límites que comparten todas las comparaciones. Una conexión a una fuente por sí sola no establece una asociación con el proveedor ni la validación para todos los entornos de cliente.

[Cómo se compara Lolly](/info/positioning.html) contiene la comparación de capacidades. Los nombres de los proveedores identifican los productos comparados. Lolly no está afiliado a ellos.
