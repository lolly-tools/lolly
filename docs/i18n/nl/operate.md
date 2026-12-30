# Uitrollen

Draai Lolly op Kubernetes, één server, een cloudaccount, YunoHost of een statische host. Voor de app op [lolly.tools](https://lolly.tools/) hoef je niets in te richten. Rol Lolly dus zelf uit als je een eigen adres, design system of gedeelde werkruimte wilt.

## Twee dingen die je kunt draaien

- ![De tool Design in de galerij van Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[De webapp van Lolly](/info/deployment.html)** Statische bestanden op elke webserver. Werk blijft in ieders eigen browser.
- ![De overzichtspagina van de Lolly Work-console](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Dezelfde app met een server: aanmelden, gedeelde projecten, een merkbibliotheek, goedkeuringen en serverexports.

## Kies wat je hebt

::: cards
- <!--i:eti-hexagon--> **[Kubernetes en Rancher](/info/work-platform-deployment.html)** Je hebt een cluster, PostgreSQL en een identiteitsprovider nodig. Je krijgt Lolly Work uit een ondertekende Helm-chart.
- <!--i:eti-monitor--> **[Eén server](/info/work-ready-made-package.html)** Je hebt een Linux-machine met Docker en een domein nodig. Je krijgt Lolly Work met HTTPS en aanmelden met een wachtwoord.
- <!--i:eti-layers--> **[AWS of MulgaDC Spinifex](/info/work-aws-compatible.html)** Je hebt een account nodig dat servers mag aanmaken. Je krijgt Lolly Work op een cluster of op één virtuele machine.
- <!--i:eti-globe--> **[UpCloud of Evroc](/info/work-cloud-deployment.html)** Je hebt een account en OpenTofu of Terraform nodig. Je krijgt een nieuwe server met firewall, klaar voor Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Je hebt een YunoHost-server en een eigen domein nodig. Je krijgt Lolly Work, waarbij je je aanmeldt met je YunoHost-accounts.
- <!--i:eti-file--> **[Een statische host](/info/deployment.html#build-the-files)** Je hebt een webserver of CDN nodig, welke maakt niet uit. Je krijgt alleen de webapp, online of achter je firewall.
:::

Wil je alleen de webapp op een cluster, gebruik dan de [eigen chart van de webapp](/info/build-kubernetes.html). Wil je de desktop- en mobiele apps verspreiden, begin dan bij [Lolly op je apparaat](/info/install.html).

## Probeer Lolly Work eerst

::: cards
- <!--i:eti-eye--> **[De openbare demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Meld je in je browser aan als voorbeeldmarketeer of -beheerder.
- <!--i:eti-hexagon--> **[Eén Helm-opdracht](/info/work-platform-deployment.html#try-it-with-one-command)** De beheerconsole op je cluster, met voorbeeldpersonen en zonder database.
- <!--i:eti-cpu--> **[Je eigen computer](/info/work-install.html#1-try-it-on-your-computer)** Een lokale kopie vanuit de broncode, met Node.
:::

## Na de installatie

::: cols
## De instantie instellen

- [Eerste instellingen](/info/work-customer-setup.html)
- [Alle instellingen](/info/work-configuration.html)
- [Single sign-on en SCIM](/info/work-enterprise-identity.html)
- [Ondertekende exports](/info/work-c2pa.html)
- [Externe diensten die de app mag bereiken](/info/connector-origins.html)

## Draaiende houden

- [Upgrades, back-ups en herstel](/info/work-operations.html)
- [Metrics en waarschuwingen](/info/work-metrics.html)
- [Gebruiksdashboards](/info/work-telemetry.html)
- [Een CDN ervoor](/info/work-edge-cdn.html)
- [Het auditlog](/info/work-audit.html)

## Controleren en bouwen

- [Welke tests elk pakket heeft doorstaan](/info/work-official-installations.html)
- [Hoe de onderdelen samenwerken](/info/work-deployment.html)
- [Controleren vóór productie](/info/work-production-readiness.html)
- [De apps zelf bouwen](/info/build-guide.html)
:::
