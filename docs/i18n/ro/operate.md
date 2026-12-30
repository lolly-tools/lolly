# Implementare

Rulează Lolly pe Kubernetes, pe un singur server, într-un cont de cloud, pe YunoHost sau pe o gazdă statică. Aplicația de la [lolly.tools](https://lolly.tools/) nu are nevoie de configurare, așa că fă o implementare când vrei propria adresă, propriul sistem de design sau propriul spațiu de lucru partajat.

## Două lucruri pe care le poți rula

- ![Instrumentul Design din galeria Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Aplicația web Lolly](/info/deployment.html)** Fișiere statice pe orice server web. Munca rămâne în browserul fiecăruia.
- ![Pagina Overview din consola Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Aceeași aplicație, cu un server: autentificare, proiecte partajate, o bibliotecă de brand, aprobări și exporturi pe server.

## Alege după ce ai deja

::: cards
- <!--i:eti-hexagon--> **[Kubernetes și Rancher](/info/work-platform-deployment.html)** Ai nevoie de un cluster, de PostgreSQL și de un furnizor de identitate. Primești Lolly Work dintr-un chart Helm semnat.
- <!--i:eti-monitor--> **[Un singur server](/info/work-ready-made-package.html)** Ai nevoie de o mașină Linux cu Docker și de un domeniu. Primești Lolly Work cu HTTPS și autentificare cu parolă.
- <!--i:eti-layers--> **[AWS sau MulgaDC Spinifex](/info/work-aws-compatible.html)** Ai nevoie de un cont care poate crea servere. Primești Lolly Work pe un cluster sau pe o mașină virtuală.
- <!--i:eti-globe--> **[UpCloud sau Evroc](/info/work-cloud-deployment.html)** Ai nevoie de un cont și de OpenTofu sau Terraform. Primești un server nou cu firewall, pregătit pentru Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Ai nevoie de un server YunoHost și de un domeniu întreg. Primești Lolly Work cu autentificare din conturile tale YunoHost.
- <!--i:eti-file--> **[O gazdă statică](/info/deployment.html#build-the-files)** Ai nevoie de orice server web sau CDN. Primești doar aplicația web, online sau în spatele firewallului tău.
:::

Pentru aplicația web singură pe un cluster, folosește [chartul propriu al aplicației web](/info/build-kubernetes.html). Ca să distribui aplicațiile desktop și mobile, începe cu [Lolly pe dispozitivul tău](/info/install.html).

## Încearcă mai întâi Lolly Work

::: cards
- <!--i:eti-eye--> **[Demonstrația publică](/info/start/what-lolly-work-does-today.html#try-the-demo)** Autentifică-te din browser cu un profil demonstrativ, de marketing sau de administrator.
- <!--i:eti-hexagon--> **[O singură comandă Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Consola de administrare pe clusterul tău, cu persoane demonstrative și fără bază de date.
- <!--i:eti-cpu--> **[Propriul computer](/info/work-install.html#1-try-it-on-your-computer)** O copie locală din codul sursă, cu Node.
:::

## După instalare

::: cols
## Configurează instanța

- [Primele setări](/info/work-customer-setup.html)
- [Toate setările](/info/work-configuration.html)
- [Autentificare unică și SCIM](/info/work-enterprise-identity.html)
- [Exporturi semnate](/info/work-c2pa.html)
- [Serviciile externe la care poate ajunge aplicația](/info/connector-origins.html)

## Menține totul în funcțiune

- [Actualizări, backupuri și recuperare](/info/work-operations.html)
- [Metrici și alerte](/info/work-metrics.html)
- [Tablouri de bord cu utilizarea](/info/work-telemetry.html)
- [Un CDN în față](/info/work-edge-cdn.html)
- [Jurnalul de audit](/info/work-audit.html)

## Verifică și compilează

- [Ce teste a trecut fiecare pachet](/info/work-official-installations.html)
- [Cum se leagă părțile între ele](/info/work-deployment.html)
- [Verifică înainte de producție](/info/work-production-readiness.html)
- [Compilează singur aplicațiile](/info/build-guide.html)
:::
