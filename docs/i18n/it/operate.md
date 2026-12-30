# Distribuisci

Usa Lolly su Kubernetes, un server, un account cloud, YunoHost o un hosting statico. L'app su [lolly.tools](https://lolly.tools/) non richiede configurazione, quindi distribuisci Lolly quando vuoi un tuo indirizzo, un tuo design system o uno spazio di lavoro condiviso.

## Due cose che puoi ospitare

- ![Lo strumento Design nella galleria di Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[L'app web di Lolly](/info/deployment.html)** File statici su qualsiasi server web. Il lavoro resta nel browser di ognuno.
- ![La pagina Overview della console di Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** La stessa app con un server: accesso, progetti condivisi, una libreria del brand, approvazioni ed esportazioni sul server.

## Parti da ciò che hai

::: cards
- <!--i:eti-hexagon--> **[Kubernetes e Rancher](/info/work-platform-deployment.html)** Ti servono un cluster, PostgreSQL e un provider di identità. Ottieni Lolly Work da un chart Helm firmato.
- <!--i:eti-monitor--> **[Un server](/info/work-ready-made-package.html)** Ti servono una macchina Linux con Docker e un dominio. Ottieni Lolly Work con HTTPS e accesso con password.
- <!--i:eti-layers--> **[AWS o MulgaDC Spinifex](/info/work-aws-compatible.html)** Ti serve un account che possa creare server. Ottieni Lolly Work su un cluster o su una sola macchina virtuale.
- <!--i:eti-globe--> **[UpCloud o Evroc](/info/work-cloud-deployment.html)** Ti servono un account e OpenTofu o Terraform. Ottieni un nuovo server e un firewall, pronti per Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Ti servono un server YunoHost e un dominio intero. Ottieni Lolly Work con l'accesso dai tuoi account YunoHost.
- <!--i:eti-file--> **[Un hosting statico](/info/deployment.html#build-the-files)** Ti serve un qualsiasi server web o una CDN. Ottieni solo l'app web, online o dietro il tuo firewall.
:::

Per avere solo l'app web su un cluster, usa il [chart dell'app web](/info/build-kubernetes.html). Per distribuire le app desktop e mobili, inizia da [Lolly sul tuo dispositivo](/info/install.html).

## Prova prima Lolly Work

::: cards
- <!--i:eti-eye--> **[La demo pubblica](/info/start/what-lolly-work-does-today.html#try-the-demo)** Accedi dal browser come marketer o amministratore di esempio.
- <!--i:eti-hexagon--> **[Un solo comando Helm](/info/work-platform-deployment.html#try-it-with-one-command)** La console di amministrazione sul tuo cluster, con persone di esempio e senza database.
- <!--i:eti-cpu--> **[Il tuo computer](/info/work-install.html#1-try-it-on-your-computer)** Una copia locale dal codice sorgente, con Node.
:::

## Dopo l'installazione

::: cols
## Configura l'istanza

- [Prime impostazioni](/info/work-customer-setup.html)
- [Tutte le impostazioni](/info/work-configuration.html)
- [Single sign-on e SCIM](/info/work-enterprise-identity.html)
- [Esportazioni firmate](/info/work-c2pa.html)
- [Servizi esterni raggiungibili dall'app](/info/connector-origins.html)

## Mantieni attivo il servizio

- [Aggiornamenti, backup e ripristino](/info/work-operations.html)
- [Metriche e avvisi](/info/work-metrics.html)
- [Dashboard di utilizzo](/info/work-telemetry.html)
- [Una CDN davanti](/info/work-edge-cdn.html)
- [Il registro di audit](/info/work-audit.html)

## Controlla e compila

- [Quali verifiche ha superato ogni pacchetto](/info/work-official-installations.html)
- [Come si combinano le parti](/info/work-deployment.html)
- [Controlla prima della produzione](/info/work-production-readiness.html)
- [Compila tu le app](/info/build-guide.html)
:::
