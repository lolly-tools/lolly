# Distribuer

Kjør Lolly på Kubernetes, én server, en skykonto, YunoHost eller en statisk vert. Appen på [lolly.tools](https://lolly.tools/) trenger ikke noe oppsett, så kjør din egen når du vil ha egen adresse, eget designsystem eller et eget delt arbeidsområde.

## To ting du kan kjøre

- ![Design-verktøyet i Lolly-galleriet](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lollys nettapp](/info/deployment.html)** Statiske filer på en hvilken som helst nettserver. Arbeidet blir i nettleseren til den enkelte.
- ![Siden Overview i konsollen til Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Den samme appen med en server: innlogging, delte prosjekter, et merkevarebibliotek, godkjenninger og eksport på serveren.

## Velg ut fra det du har

::: cards
- <!--i:eti-hexagon--> **[Kubernetes og Rancher](/info/work-platform-deployment.html)** Du trenger en klynge, PostgreSQL og en identitetsleverandør. Du får Lolly Work fra et signert Helm-chart.
- <!--i:eti-monitor--> **[Én server](/info/work-ready-made-package.html)** Du trenger en Linux-maskin med Docker og et domene. Du får Lolly Work med HTTPS og innlogging med passord.
- <!--i:eti-layers--> **[AWS eller MulgaDC Spinifex](/info/work-aws-compatible.html)** Du trenger en konto som kan opprette servere. Du får Lolly Work på en klynge eller på én virtuell maskin.
- <!--i:eti-globe--> **[UpCloud eller Evroc](/info/work-cloud-deployment.html)** Du trenger en konto og OpenTofu eller Terraform. Du får en ny server og brannmur, klar for Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Du trenger en YunoHost-server og et helt domene. Du får Lolly Work med innlogging fra YunoHost-kontoene dine.
- <!--i:eti-file--> **[En statisk vert](/info/deployment.html#build-the-files)** Du trenger en hvilken som helst nettserver eller et CDN. Du får bare nettappen, på nett eller bak brannmuren.
:::

Vil du bare ha nettappen på en klynge, bruker du [nettappens eget chart](/info/build-kubernetes.html). Skal du dele ut skrivebords- og mobilappene, begynner du med [Lolly på enheten din](/info/install.html).

## Prøv Lolly Work først

::: cards
- <!--i:eti-eye--> **[Den offentlige demoen](/info/start/what-lolly-work-does-today.html#try-the-demo)** Logg inn i nettleseren med en eksempelprofil, som markedsfører eller administrator.
- <!--i:eti-hexagon--> **[Én Helm-kommando](/info/work-platform-deployment.html#try-it-with-one-command)** Administrasjonskonsollen på klyngen din, med eksempelpersoner og uten database.
- <!--i:eti-cpu--> **[Din egen datamaskin](/info/work-install.html#1-try-it-on-your-computer)** En lokal kopi fra kildekoden, med Node.
:::

## Etter installasjonen

::: cols
## Konfigurer instansen

- [De første innstillingene](/info/work-customer-setup.html)
- [Alle innstillinger](/info/work-configuration.html)
- [Enkel pålogging og SCIM](/info/work-enterprise-identity.html)
- [Signerte eksporter](/info/work-c2pa.html)
- [Eksterne tjenester appen kan nå](/info/connector-origins.html)

## Hold det i gang

- [Oppgraderinger, sikkerhetskopier og gjenoppretting](/info/work-operations.html)
- [Målinger og varsler](/info/work-metrics.html)
- [Dashbord for bruk](/info/work-telemetry.html)
- [Et CDN foran](/info/work-edge-cdn.html)
- [Revisjonsloggen](/info/work-audit.html)

## Sjekk og bygg

- [Hvilke tester hver pakke har bestått](/info/work-official-installations.html)
- [Slik henger delene sammen](/info/work-deployment.html)
- [Sjekk før produksjon](/info/work-production-readiness.html)
- [Bygg appene selv](/info/build-guide.html)
:::
