# Deploy

Run Lolly on Kubernetes, one server, a cloud account, YunoHost or a static host. The app at [lolly.tools](https://lolly.tools/) needs no setup, so deploy when you want your own address, design system or shared workspace.

## Two things you can run

- ![The Design tool in the Lolly gallery](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[The Lolly web app](/info/deployment.html)** Static files on any web server. Work stays in each person's browser.
- ![The Overview page of the Lolly Work console](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** The same app with a server: sign-in, shared projects, a brand library, approvals and server exports.

## Pick what you have

::: cards
- <!--i:eti-hexagon--> **[Kubernetes and Rancher](/info/work-platform-deployment.html)** You need a cluster, PostgreSQL and an identity provider. You get Lolly Work from a signed Helm chart.
- <!--i:eti-monitor--> **[One server](/info/work-ready-made-package.html)** You need a Linux machine with Docker and a domain. You get Lolly Work with HTTPS and password sign-in.
- <!--i:eti-layers--> **[AWS or MulgaDC Spinifex](/info/work-aws-compatible.html)** You need an account that can create servers. You get Lolly Work on a cluster or on one virtual machine.
- <!--i:eti-globe--> **[UpCloud or Evroc](/info/work-cloud-deployment.html)** You need an account and OpenTofu or Terraform. You get a new server and firewall, ready for Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** You need a YunoHost server and a whole domain. You get Lolly Work with sign-in from your YunoHost accounts.
- <!--i:eti-file--> **[A static host](/info/deployment.html#build-the-files)** You need any web server or CDN. You get the web app alone, online or behind your firewall.
:::

For the web app alone on a cluster, use the [web app's own chart](/info/build-kubernetes.html). To hand out the desktop and mobile apps, start with [Lolly on your device](/info/install.html).

## Try Lolly Work first

::: cards
- <!--i:eti-eye--> **[The public demo](/info/start/what-lolly-work-does-today.html#try-the-demo)** Sign in as a sample marketer or admin in your browser.
- <!--i:eti-hexagon--> **[One Helm command](/info/work-platform-deployment.html#try-it-with-one-command)** The admin console on your cluster, with sample people and no database.
- <!--i:eti-cpu--> **[Your own computer](/info/work-install.html#1-try-it-on-your-computer)** A local copy from source, with Node.
:::

## After the install

::: cols
## Configure the instance

- [First settings](/info/work-customer-setup.html)
- [Every setting](/info/work-configuration.html)
- [Single sign-on and SCIM](/info/work-enterprise-identity.html)
- [Signed exports](/info/work-c2pa.html)
- [Outside services the app may reach](/info/connector-origins.html)

## Keep it running

- [Upgrades, backups and recovery](/info/work-operations.html)
- [Metrics and alerts](/info/work-metrics.html)
- [Usage dashboards](/info/work-telemetry.html)
- [A CDN in front](/info/work-edge-cdn.html)
- [The audit log](/info/work-audit.html)

## Check and build

- [What each package has passed](/info/work-official-installations.html)
- [How the parts fit together](/info/work-deployment.html)
- [Check before production](/info/work-production-readiness.html)
- [Build the apps yourself](/info/build-guide.html)
:::
