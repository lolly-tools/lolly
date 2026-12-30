# Desplegar

Usa Lolly en Kubernetes, un servidor, una cuenta en la nube, YunoHost o un alojamiento estático. La aplicación de [lolly.tools](https://lolly.tools/) no necesita configuración, así que despliega Lolly cuando quieras tu propia dirección, tu sistema de diseño o un espacio de trabajo compartido.

## Dos cosas que puedes alojar

- ![La herramienta Design en la galería de Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[La aplicación web de Lolly](/info/deployment.html)** Archivos estáticos en cualquier servidor web. El trabajo se queda en el navegador de cada persona.
- ![La página Overview de la consola de Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** La misma aplicación con un servidor: inicio de sesión, proyectos compartidos, una biblioteca de marca, aprobaciones y exportaciones en el servidor.

## Elige según lo que tienes

::: cards
- <!--i:eti-hexagon--> **[Kubernetes y Rancher](/info/work-platform-deployment.html)** Necesitas un clúster, PostgreSQL y un proveedor de identidad. Obtienes Lolly Work desde un chart de Helm firmado.
- <!--i:eti-monitor--> **[Un servidor](/info/work-ready-made-package.html)** Necesitas una máquina Linux con Docker y un dominio. Obtienes Lolly Work con HTTPS e inicio de sesión con contraseña.
- <!--i:eti-layers--> **[AWS o MulgaDC Spinifex](/info/work-aws-compatible.html)** Necesitas una cuenta que pueda crear servidores. Obtienes Lolly Work en un clúster o en una sola máquina virtual.
- <!--i:eti-globe--> **[UpCloud o Evroc](/info/work-cloud-deployment.html)** Necesitas una cuenta y OpenTofu o Terraform. Obtienes un servidor y un cortafuegos nuevos, listos para Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Necesitas un servidor YunoHost y un dominio completo. Obtienes Lolly Work con inicio de sesión desde tus cuentas de YunoHost.
- <!--i:eti-file--> **[Un alojamiento estático](/info/deployment.html#build-the-files)** Necesitas cualquier servidor web o CDN. Obtienes solo la aplicación web, en internet o detrás de tu cortafuegos.
:::

Para usar solo la aplicación web en un clúster, utiliza el [chart propio de la aplicación web](/info/build-kubernetes.html). Para repartir las aplicaciones de escritorio y móviles, empieza por [Lolly en tu dispositivo](/info/install.html).

## Prueba antes Lolly Work

::: cards
- <!--i:eti-eye--> **[La demo pública](/info/start/what-lolly-work-does-today.html#try-the-demo)** Inicia sesión en tu navegador como responsable de marketing o administrador de ejemplo.
- <!--i:eti-hexagon--> **[Un solo comando de Helm](/info/work-platform-deployment.html#try-it-with-one-command)** La consola de administración en tu clúster, con personas de ejemplo y sin base de datos.
- <!--i:eti-cpu--> **[Tu propio ordenador](/info/work-install.html#1-try-it-on-your-computer)** Una copia local desde el código fuente, con Node.
:::

## Después de instalar

::: cols
## Configura la instancia

- [Primeros ajustes](/info/work-customer-setup.html)
- [Todos los ajustes](/info/work-configuration.html)
- [Inicio de sesión único y SCIM](/info/work-enterprise-identity.html)
- [Exportaciones firmadas](/info/work-c2pa.html)
- [Servicios externos a los que puede llegar la aplicación](/info/connector-origins.html)

## Mantén el servicio en marcha

- [Actualizaciones, copias de seguridad y recuperación](/info/work-operations.html)
- [Métricas y alertas](/info/work-metrics.html)
- [Paneles de uso](/info/work-telemetry.html)
- [Una CDN por delante](/info/work-edge-cdn.html)
- [El registro de auditoría](/info/work-audit.html)

## Comprueba y compila

- [Qué pruebas ha superado cada paquete](/info/work-official-installations.html)
- [Cómo encajan las piezas](/info/work-deployment.html)
- [Comprobar antes de producción](/info/work-production-readiness.html)
- [Compilar tú las aplicaciones](/info/build-guide.html)
:::
