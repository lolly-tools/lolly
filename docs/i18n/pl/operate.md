# Wdrażanie

Uruchom Lolly na Kubernetes, jednym serwerze, koncie w chmurze, YunoHost lub hostingu statycznym. Aplikacja na [lolly.tools](https://lolly.tools/) nie wymaga konfiguracji, więc własne wdrożenie przyda się, gdy chcesz mieć własny adres, system projektowy lub wspólną przestrzeń roboczą.

## Dwie rzeczy, które możesz uruchomić

- ![Narzędzie Design w galerii Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Aplikacja webowa Lolly](/info/deployment.html)** Pliki statyczne na dowolnym serwerze WWW. Praca zostaje w przeglądarce każdej osoby.
- ![Strona Overview w konsoli Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Ta sama aplikacja z serwerem: logowanie, wspólne projekty, biblioteka marki, zatwierdzanie i eksport na serwerze.

## Wybierz to, co masz

::: cards
- <!--i:eti-hexagon--> **[Kubernetes i Rancher](/info/work-platform-deployment.html)** Potrzebujesz klastra, PostgreSQL i dostawcy tożsamości. Dostajesz Lolly Work z podpisanego charta Helm.
- <!--i:eti-monitor--> **[Jeden serwer](/info/work-ready-made-package.html)** Potrzebujesz maszyny z Linuksem, Dockera i domeny. Dostajesz Lolly Work z HTTPS i logowaniem hasłem.
- <!--i:eti-layers--> **[AWS lub MulgaDC Spinifex](/info/work-aws-compatible.html)** Potrzebujesz konta, które może tworzyć serwery. Dostajesz Lolly Work na klastrze lub na jednej maszynie wirtualnej.
- <!--i:eti-globe--> **[UpCloud lub Evroc](/info/work-cloud-deployment.html)** Potrzebujesz konta oraz OpenTofu lub Terraform. Dostajesz nowy serwer z zaporą, gotowy na Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Potrzebujesz serwera YunoHost i całej domeny. Dostajesz Lolly Work z logowaniem na konta YunoHost.
- <!--i:eti-file--> **[Hosting statyczny](/info/deployment.html#build-the-files)** Potrzebujesz dowolnego serwera WWW lub CDN. Dostajesz samą aplikację webową, online lub za zaporą.
:::

Do samej aplikacji webowej na klastrze użyj [jej własnego charta](/info/build-kubernetes.html). Aby rozdać aplikacje desktopowe i mobilne, zacznij od strony [Lolly na Twoim urządzeniu](/info/install.html).

## Najpierw wypróbuj Lolly Work

::: cards
- <!--i:eti-eye--> **[Publiczne demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Zaloguj się w przeglądarce jako przykładowy marketer lub administrator.
- <!--i:eti-hexagon--> **[Jedno polecenie Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Konsola administratora na Twoim klastrze, z przykładowymi osobami i bez bazy danych.
- <!--i:eti-cpu--> **[Twój komputer](/info/work-install.html#1-try-it-on-your-computer)** Lokalna kopia ze źródeł, z Node.
:::

## Po instalacji

::: cols
## Skonfiguruj instancję

- [Pierwsze ustawienia](/info/work-customer-setup.html)
- [Wszystkie ustawienia](/info/work-configuration.html)
- [Logowanie jednokrotne i SCIM](/info/work-enterprise-identity.html)
- [Podpisane eksporty](/info/work-c2pa.html)
- [Usługi zewnętrzne, z którymi aplikacja może się łączyć](/info/connector-origins.html)

## Utrzymuj ją w ruchu

- [Aktualizacje, kopie zapasowe i odtwarzanie](/info/work-operations.html)
- [Metryki i alerty](/info/work-metrics.html)
- [Dashboardy użycia](/info/work-telemetry.html)
- [CDN przed serwerem](/info/work-edge-cdn.html)
- [Dziennik audytu](/info/work-audit.html)

## Sprawdzanie i budowanie

- [Jakie testy przeszedł każdy pakiet](/info/work-official-installations.html)
- [Jak części do siebie pasują](/info/work-deployment.html)
- [Sprawdź przed produkcją](/info/work-production-readiness.html)
- [Zbuduj aplikacje samodzielnie](/info/build-guide.html)
:::
