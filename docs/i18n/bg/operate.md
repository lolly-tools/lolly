# Внедряване

Пусни Lolly на Kubernetes, на един сървър, в облачен акаунт, на YunoHost или на статичен хостинг. Приложението на [lolly.tools](https://lolly.tools/) не изисква настройка, затова внедрявай, когато искаш собствен адрес, дизайн система или споделено работно пространство.

## Две неща, които можеш да пуснеш

- ![Инструментът Design в галерията на Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Уеб приложението Lolly](/info/deployment.html)** Статични файлове на всеки уеб сървър. Работата остава в браузъра на всеки човек.
- ![Страницата Overview в конзолата на Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Същото приложение със сървър: вход, споделени проекти, библиотека на марката, одобрения и експорт на сървъра.

## Избери това, с което разполагаш

::: cards
- <!--i:eti-hexagon--> **[Kubernetes и Rancher](/info/work-platform-deployment.html)** Трябват ти клъстер, PostgreSQL и доставчик на самоличност. Получаваш Lolly Work от подписан Helm chart.
- <!--i:eti-monitor--> **[Един сървър](/info/work-ready-made-package.html)** Трябват ти машина с Linux и Docker и домейн. Получаваш Lolly Work с HTTPS и вход с парола.
- <!--i:eti-layers--> **[AWS или MulgaDC Spinifex](/info/work-aws-compatible.html)** Трябва ти акаунт, който може да създава сървъри. Получаваш Lolly Work на клъстер или на една виртуална машина.
- <!--i:eti-globe--> **[UpCloud или Evroc](/info/work-cloud-deployment.html)** Трябват ти акаунт и OpenTofu или Terraform. Получаваш нов сървър и защитна стена, готови за Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Трябват ти сървър YunoHost и цял домейн. Получаваш Lolly Work с вход през акаунтите ти в YunoHost.
- <!--i:eti-file--> **[Статичен хостинг](/info/deployment.html#build-the-files)** Трябва ти произволен уеб сървър или CDN. Получаваш само уеб приложението, онлайн или зад твоята защитна стена.
:::

Ако искаш само уеб приложението на клъстер, използвай [собствения му chart](/info/build-kubernetes.html). За да раздадеш настолните и мобилните приложения, започни с [Lolly на твоето устройство](/info/install.html).

## Първо опитай Lolly Work

::: cards
- <!--i:eti-eye--> **[Публичното демо](/info/start/what-lolly-work-does-today.html#try-the-demo)** Влез в браузъра си като примерен маркетолог или администратор.
- <!--i:eti-hexagon--> **[Една команда с Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Администраторската конзола на твоя клъстер, с примерни хора и без база данни.
- <!--i:eti-cpu--> **[Твоят компютър](/info/work-install.html#1-try-it-on-your-computer)** Локално копие от изходния код, с Node.
:::

## След инсталирането

::: cols
## Настрой инстанцията

- [Първи настройки](/info/work-customer-setup.html)
- [Всички настройки](/info/work-configuration.html)
- [Единен вход и SCIM](/info/work-enterprise-identity.html)
- [Подписани експорти](/info/work-c2pa.html)
- [Външни услуги, до които приложението може да достига](/info/connector-origins.html)

## Поддържай я в работа

- [Надграждане, архиви и възстановяване](/info/work-operations.html)
- [Метрики и сигнали](/info/work-metrics.html)
- [Табла за използването](/info/work-telemetry.html)
- [CDN пред сървъра](/info/work-edge-cdn.html)
- [Журналът за одит](/info/work-audit.html)

## Проверка и компилиране

- [Какви проверки е минал всеки пакет](/info/work-official-installations.html)
- [Как се свързват частите](/info/work-deployment.html)
- [Провери преди реална работа](/info/work-production-readiness.html)
- [Компилирай приложенията сам](/info/build-guide.html)
:::
