# Nasazení

Provozuj Lolly na Kubernetes, na jednom serveru, v cloudu, na YunoHost nebo na statickém hostingu. Aplikace na [lolly.tools](https://lolly.tools/) nevyžaduje žádné nastavení, takže vlastní nasazení potřebuješ, až když chceš vlastní adresu, designový systém nebo sdílený pracovní prostor.

## Dvě věci, které můžeš provozovat

- ![Nástroj Design v galerii Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Webová aplikace Lolly](/info/deployment.html)** Statické soubory na libovolném webovém serveru. Práce zůstává v prohlížeči každého člověka.
- ![Stránka Overview v konzoli Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Stejná aplikace se serverem: přihlašování, sdílené projekty, knihovna značky, schvalování a exporty na serveru.

## Vyber si podle toho, co máš

::: cards
- <!--i:eti-hexagon--> **[Kubernetes a Rancher](/info/work-platform-deployment.html)** Potřebuješ cluster, PostgreSQL a poskytovatele identity. Získáš Lolly Work z podepsaného Helm chartu.
- <!--i:eti-monitor--> **[Jeden server](/info/work-ready-made-package.html)** Potřebuješ počítač s Linuxem, Docker a doménu. Získáš Lolly Work s HTTPS a přihlašováním heslem.
- <!--i:eti-layers--> **[AWS nebo MulgaDC Spinifex](/info/work-aws-compatible.html)** Potřebuješ účet, který může vytvářet servery. Získáš Lolly Work na clusteru nebo na jednom virtuálním stroji.
- <!--i:eti-globe--> **[UpCloud nebo Evroc](/info/work-cloud-deployment.html)** Potřebuješ účet a OpenTofu nebo Terraform. Získáš nový server s firewallem, připravený pro Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Potřebuješ server YunoHost a celou doménu. Získáš Lolly Work s přihlašováním přes účty YunoHost.
- <!--i:eti-file--> **[Statický hosting](/info/deployment.html#build-the-files)** Potřebuješ libovolný webový server nebo CDN. Získáš samotnou webovou aplikaci, online nebo za firewallem.
:::

Pro samotnou webovou aplikaci na clusteru použij [její vlastní chart](/info/build-kubernetes.html). Pokud chceš rozdat desktopové a mobilní aplikace, začni stránkou [Lolly na tvém zařízení](/info/install.html).

## Nejdřív si Lolly Work vyzkoušej

::: cards
- <!--i:eti-eye--> **[Veřejné demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Přihlas se v prohlížeči jako ukázkový marketér nebo správce.
- <!--i:eti-hexagon--> **[Jeden příkaz Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Konzole správce na tvém clusteru, s ukázkovými lidmi a bez databáze.
- <!--i:eti-cpu--> **[Tvůj počítač](/info/work-install.html#1-try-it-on-your-computer)** Místní kopie ze zdrojového kódu, s Node.
:::

## Po instalaci

::: cols
## Nastav instanci

- [První nastavení](/info/work-customer-setup.html)
- [Všechna nastavení](/info/work-configuration.html)
- [Jednotné přihlášení a SCIM](/info/work-enterprise-identity.html)
- [Podepsané exporty](/info/work-c2pa.html)
- [Vnější služby, ke kterým se aplikace smí připojit](/info/connector-origins.html)

## Udržuj ji v chodu

- [Aktualizace, zálohy a obnova](/info/work-operations.html)
- [Metriky a upozornění](/info/work-metrics.html)
- [Dashboardy využití](/info/work-telemetry.html)
- [CDN před serverem](/info/work-edge-cdn.html)
- [Auditní záznam](/info/work-audit.html)

## Kontrola a sestavení

- [Čím který balíček prošel](/info/work-official-installations.html)
- [Jak do sebe části zapadají](/info/work-deployment.html)
- [Zkontroluj před ostrým provozem](/info/work-production-readiness.html)
- [Sestav si aplikace sám](/info/build-guide.html)
:::
