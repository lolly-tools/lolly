# Розгортання

Запустіть Lolly на Kubernetes, на одному сервері, у хмарі, на YunoHost або на статичному хостингу. Застосунок на [lolly.tools](https://lolly.tools/) не потребує налаштування, тож власне розгортання знадобиться, коли ви захочете мати свою адресу, дизайн-систему або спільний робочий простір.

## Дві речі, які можна запустити

- ![Інструмент Design у галереї Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[Вебзастосунок Lolly](/info/deployment.html)** Статичні файли на будь-якому вебсервері. Робота залишається в браузері кожної людини.
- ![Сторінка Overview у консолі Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** Той самий застосунок із сервером: вхід, спільні проєкти, бібліотека бренду, погодження та експорт на сервері.

## Виберіть те, що маєте

::: cards
- <!--i:eti-hexagon--> **[Kubernetes і Rancher](/info/work-platform-deployment.html)** Потрібні кластер, PostgreSQL і постачальник ідентичності. Ви отримаєте Lolly Work з підписаного чарта Helm.
- <!--i:eti-monitor--> **[Один сервер](/info/work-ready-made-package.html)** Потрібні комп'ютер з Linux, Docker і домен. Ви отримаєте Lolly Work з HTTPS і входом за паролем.
- <!--i:eti-layers--> **[AWS або MulgaDC Spinifex](/info/work-aws-compatible.html)** Потрібен обліковий запис, який може створювати сервери. Ви отримаєте Lolly Work на кластері або на одній віртуальній машині.
- <!--i:eti-globe--> **[UpCloud або Evroc](/info/work-cloud-deployment.html)** Потрібні обліковий запис і OpenTofu або Terraform. Ви отримаєте новий сервер із брандмауером, готовий для Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Потрібні сервер YunoHost і цілий домен. Ви отримаєте Lolly Work із входом через облікові записи YunoHost.
- <!--i:eti-file--> **[Статичний хостинг](/info/deployment.html#build-the-files)** Потрібен будь-який вебсервер або CDN. Ви отримаєте лише вебзастосунок, онлайн або за брандмауером.
:::

Щоб запустити в кластері лише вебзастосунок, скористайтеся [його власним чартом](/info/build-kubernetes.html). Щоб роздати десктопні й мобільні застосунки, почніть зі сторінки [Lolly на вашому пристрої](/info/install.html).

## Спершу спробуйте Lolly Work

::: cards
- <!--i:eti-eye--> **[Публічне демо](/info/start/what-lolly-work-does-today.html#try-the-demo)** Увійдіть у браузері як маркетолог або адміністратор із прикладу.
- <!--i:eti-hexagon--> **[Одна команда Helm](/info/work-platform-deployment.html#try-it-with-one-command)** Консоль адміністратора у вашому кластері, з людьми для прикладу й без бази даних.
- <!--i:eti-cpu--> **[Ваш комп'ютер](/info/work-install.html#1-try-it-on-your-computer)** Локальна копія з вихідного коду, з Node.
:::

## Після встановлення

::: cols
## Налаштуйте екземпляр

- [Перші налаштування](/info/work-customer-setup.html)
- [Усі налаштування](/info/work-configuration.html)
- [Єдиний вхід і SCIM](/info/work-enterprise-identity.html)
- [Підписані експорти](/info/work-c2pa.html)
- [Зовнішні сервіси, до яких може звертатися застосунок](/info/connector-origins.html)

## Підтримуйте його роботу

- [Оновлення, резервні копії та відновлення](/info/work-operations.html)
- [Метрики й сповіщення](/info/work-metrics.html)
- [Дашборди використання](/info/work-telemetry.html)
- [CDN перед сервером](/info/work-edge-cdn.html)
- [Журнал аудиту](/info/work-audit.html)

## Перевірка й збирання

- [Які перевірки пройшов кожен пакет](/info/work-official-installations.html)
- [Як частини поєднуються](/info/work-deployment.html)
- [Перевірте перед запуском у роботу](/info/work-production-readiness.html)
- [Зберіть застосунки самостійно](/info/build-guide.html)
:::
