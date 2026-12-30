# Bereitstellen

Betreiben Sie Lolly auf Kubernetes, einem einzelnen Server, in einem Cloud-Konto, mit YunoHost oder auf einem statischen Host. Die App unter [lolly.tools](https://lolly.tools/) braucht keine Einrichtung. Eine eigene Bereitstellung lohnt sich, wenn Sie eine eigene Adresse, ein eigenes Designsystem oder einen gemeinsamen Arbeitsbereich möchten.

## Zwei Dinge, die Sie betreiben können

- ![Das Tool Design in der Lolly-Galerie](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Die Lolly-Web-App](/info/deployment.html)** Statische Dateien auf einem beliebigen Webserver. Die Arbeit bleibt im Browser der jeweiligen Person.
- ![Die Übersichtsseite der Lolly Work-Konsole](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Dieselbe App mit einem Server: Anmeldung, gemeinsame Projekte, eine Markenbibliothek, Freigaben und Server-Exporte.

## Wählen Sie, was Sie haben

::: cards
- <!--i:eti-hexagon--> **[Kubernetes und Rancher](/info/work-platform-deployment.html)** Sie brauchen einen Cluster, PostgreSQL und einen Identitätsanbieter. Sie bekommen Lolly Work aus einem signierten Helm-Chart.
- <!--i:eti-monitor--> **[Ein Server](/info/work-ready-made-package.html)** Sie brauchen eine Linux-Maschine mit Docker und eine Domain. Sie bekommen Lolly Work mit HTTPS und Anmeldung per Passwort.
- <!--i:eti-layers--> **[AWS oder MulgaDC Spinifex](/info/work-aws-compatible.html)** Sie brauchen ein Konto, das Server anlegen darf. Sie bekommen Lolly Work auf einem Cluster oder auf einer virtuellen Maschine.
- <!--i:eti-globe--> **[UpCloud oder Evroc](/info/work-cloud-deployment.html)** Sie brauchen ein Konto und OpenTofu oder Terraform. Sie bekommen einen neuen Server mit Firewall, bereit für Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Sie brauchen einen YunoHost-Server und eine eigene Domain dafür. Sie bekommen Lolly Work mit Anmeldung über Ihre YunoHost-Konten.
- <!--i:eti-file--> **[Ein statischer Host](/info/deployment.html#build-the-files)** Sie brauchen einen beliebigen Webserver oder ein CDN. Sie bekommen nur die Web-App, online oder hinter Ihrer Firewall.
:::

Für die Web-App allein auf einem Cluster verwenden Sie das [eigene Chart der Web-App](/info/build-kubernetes.html). Um die Desktop- und Mobil-Apps zu verteilen, beginnen Sie mit [Lolly auf Ihrem Gerät](/info/install.html).

## Lolly Work vorher ausprobieren

::: cards
- <!--i:eti-eye--> **[Die öffentliche Demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Melden Sie sich in Ihrem Browser mit einem Beispielkonto für Marketing oder Administration an.
- <!--i:eti-hexagon--> **[Ein Helm-Befehl](/info/work-platform-deployment.html#try-it-with-one-command)** Die Admin-Konsole auf Ihrem Cluster, mit Beispielpersonen und ohne Datenbank.
- <!--i:eti-cpu--> **[Ihr eigener Computer](/info/work-install.html#1-try-it-on-your-computer)** Eine lokale Kopie aus dem Quellcode, mit Node.
:::

## Nach der Installation

::: cols
## Die Instanz konfigurieren

- [Erste Einstellungen](/info/work-customer-setup.html)
- [Alle Einstellungen](/info/work-configuration.html)
- [Single Sign-on und SCIM](/info/work-enterprise-identity.html)
- [Signierte Exporte](/info/work-c2pa.html)
- [Externe Dienste, die die App erreichen darf](/info/connector-origins.html)

## Laufender Betrieb

- [Upgrades, Sicherungen und Wiederherstellung](/info/work-operations.html)
- [Metriken und Warnungen](/info/work-metrics.html)
- [Nutzungs-Dashboards](/info/work-telemetry.html)
- [Ein CDN davor](/info/work-edge-cdn.html)
- [Das Audit-Log](/info/work-audit.html)

## Prüfen und bauen

- [Was jedes Paket bestanden hat](/info/work-official-installations.html)
- [Wie die Teile zusammenpassen](/info/work-deployment.html)
- [Vor der Produktion prüfen](/info/work-production-readiness.html)
- [Die Apps selbst bauen](/info/build-guide.html)
:::
