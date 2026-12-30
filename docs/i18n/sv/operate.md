# Distribuera

Kör Lolly på Kubernetes, en egen server, ett molnkonto, YunoHost eller en statisk värd. Appen på [lolly.tools](https://lolly.tools/) kräver ingen installation, så distribuera när du vill ha en egen adress, ett eget designsystem eller en delad arbetsyta.

## Två saker du kan köra

- ![Verktyget Design i Lollys galleri](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Lollys webbapp](/info/deployment.html)** Statiska filer på valfri webbserver. Arbetet stannar i varje persons webbläsare.
- ![Översiktssidan i Lolly Work-konsolen](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Samma app med en server: inloggning, delade projekt, ett varumärkesbibliotek, godkännanden och serverexporter.

## Utgå från det du har

::: cards
- <!--i:eti-hexagon--> **[Kubernetes och Rancher](/info/work-platform-deployment.html)** Du behöver ett kluster, PostgreSQL och en identitetsleverantör. Du får Lolly Work från en signerad Helm-chart.
- <!--i:eti-monitor--> **[En server](/info/work-ready-made-package.html)** Du behöver en Linux-maskin med Docker och en domän. Du får Lolly Work med HTTPS och inloggning med lösenord.
- <!--i:eti-layers--> **[AWS eller MulgaDC Spinifex](/info/work-aws-compatible.html)** Du behöver ett konto som kan skapa servrar. Du får Lolly Work på ett kluster eller på en virtuell maskin.
- <!--i:eti-globe--> **[UpCloud eller Evroc](/info/work-cloud-deployment.html)** Du behöver ett konto och OpenTofu eller Terraform. Du får en ny server med brandvägg, redo för Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Du behöver en YunoHost-server och en hel domän. Du får Lolly Work med inloggning från dina YunoHost-konton.
- <!--i:eti-file--> **[En statisk värd](/info/deployment.html#build-the-files)** Du behöver en webbserver eller ett CDN, vilket som helst. Du får bara webbappen, online eller bakom din brandvägg.
:::

Vill du bara ha webbappen på ett kluster använder du [webbappens egen chart](/info/build-kubernetes.html). Vill du dela ut dator- och mobilapparna börjar du med [Lolly på din enhet](/info/install.html).

## Prova Lolly Work först

::: cards
- <!--i:eti-eye--> **[Den offentliga demon](/info/start/what-lolly-work-does-today.html#try-the-demo)** Logga in i webbläsaren som exempelmarknadsförare eller exempeladministratör.
- <!--i:eti-hexagon--> **[Ett Helm-kommando](/info/work-platform-deployment.html#try-it-with-one-command)** Administrationskonsolen på ditt kluster, med exempelpersoner och utan databas.
- <!--i:eti-cpu--> **[Din egen dator](/info/work-install.html#1-try-it-on-your-computer)** En lokal kopia från källkoden, med Node.
:::

## Efter installationen

::: cols
## Konfigurera instansen

- [De första inställningarna](/info/work-customer-setup.html)
- [Alla inställningar](/info/work-configuration.html)
- [Enkel inloggning och SCIM](/info/work-enterprise-identity.html)
- [Signerade exporter](/info/work-c2pa.html)
- [Externa tjänster som appen får nå](/info/connector-origins.html)

## Löpande drift

- [Uppgraderingar, säkerhetskopior och återställning](/info/work-operations.html)
- [Mätvärden och larm](/info/work-metrics.html)
- [Instrumentpaneler för användning](/info/work-telemetry.html)
- [Ett CDN framför](/info/work-edge-cdn.html)
- [Granskningsloggen](/info/work-audit.html)

## Kontrollera och bygg

- [Vad varje paket har klarat](/info/work-official-installations.html)
- [Hur delarna hänger ihop](/info/work-deployment.html)
- [Kontrollera före produktion](/info/work-production-readiness.html)
- [Bygg apparna själv](/info/build-guide.html)
:::
