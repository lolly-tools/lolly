# Pag-deploy

Patakbuhin ang Lolly sa Kubernetes, isang server, cloud account, YunoHost o static host. Hindi kailangan ng setup ang app sa [lolly.tools](https://lolly.tools/), kaya mag-deploy kapag gusto mo ng sarili mong address, design system o shared workspace.

## Dalawang puwede mong patakbuhin

- ![Ang Design tool sa gallery ng Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Ang Lolly web app](/info/deployment.html)** Mga static file sa kahit anong web server. Nananatili ang gawa sa browser ng bawat tao.
- ![Ang Overview page ng Lolly Work console](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Ang parehong app na may server: sign-in, mga shared project, brand library, mga approval at export mula sa server.

## Piliin ang mayroon ka

::: cards
- <!--i:eti-hexagon--> **[Kubernetes at Rancher](/info/work-platform-deployment.html)** Kailangan mo ng cluster, PostgreSQL at identity provider. Makukuha mo ang Lolly Work mula sa signed na Helm chart.
- <!--i:eti-monitor--> **[Isang server](/info/work-ready-made-package.html)** Kailangan mo ng Linux machine na may Docker at ng domain. Makukuha mo ang Lolly Work na may HTTPS at sign-in gamit ang password.
- <!--i:eti-layers--> **[AWS o MulgaDC Spinifex](/info/work-aws-compatible.html)** Kailangan mo ng account na puwedeng gumawa ng mga server. Makukuha mo ang Lolly Work sa isang cluster o sa isang virtual machine.
- <!--i:eti-globe--> **[UpCloud o Evroc](/info/work-cloud-deployment.html)** Kailangan mo ng account at ng OpenTofu o Terraform. Makukuha mo ang bagong server at firewall, handa para sa Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Kailangan mo ng YunoHost server at isang buong domain. Makukuha mo ang Lolly Work na may sign-in mula sa mga YunoHost account mo.
- <!--i:eti-file--> **[Static host](/info/deployment.html#build-the-files)** Kailangan mo ng kahit anong web server o CDN. Makukuha mo ang web app lang, online o sa likod ng firewall mo.
:::

Kung web app lang ang kailangan mo sa cluster, gamitin ang [sariling chart ng web app](/info/build-kubernetes.html). Para ipamahagi ang mga desktop at mobile app, magsimula sa [Lolly sa device mo](/info/install.html).

## Subukan muna ang Lolly Work

::: cards
- <!--i:eti-eye--> **[Ang pampublikong demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Mag-sign in bilang sample na marketer o admin sa browser mo.
- <!--i:eti-hexagon--> **[Isang Helm command](/info/work-platform-deployment.html#try-it-with-one-command)** Ang admin console sa cluster mo, na may mga sample na tao at walang database.
- <!--i:eti-cpu--> **[Sarili mong computer](/info/work-install.html#1-try-it-on-your-computer)** Lokal na kopya mula sa source, gamit ang Node.
:::

## Pagkatapos ng pag-install

::: cols
## I-configure ang instance

- [Mga unang setting](/info/work-customer-setup.html)
- [Bawat setting](/info/work-configuration.html)
- [Single sign-on at SCIM](/info/work-enterprise-identity.html)
- [Mga signed na export](/info/work-c2pa.html)
- [Mga serbisyo sa labas na puwedeng abutin ng app](/info/connector-origins.html)

## Panatilihing tumatakbo

- [Mga upgrade, backup at pagbawi](/info/work-operations.html)
- [Mga metric at alerto](/info/work-metrics.html)
- [Mga dashboard ng paggamit](/info/work-telemetry.html)
- [CDN sa harap](/info/work-edge-cdn.html)
- [Ang audit log](/info/work-audit.html)

## Mag-check at mag-build

- [Mga naipasa ng bawat package](/info/work-official-installations.html)
- [Paano nagtutugma ang mga bahagi](/info/work-deployment.html)
- [I-check bago ang production](/info/work-production-readiness.html)
- [Ikaw ang mag-build ng mga app](/info/build-guide.html)
:::
