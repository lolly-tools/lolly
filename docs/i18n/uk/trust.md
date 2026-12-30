# Довіра

Lolly створює файли на вашому власному пристрої. Ці посібники пояснюють, як це працює і як переконатися в цьому самостійно.

> **Інтернет у Lolly необов'язковий: користуйтеся ним, коли він допомагає, і ніколи не віддавайте контроль.** Шрифт, який ви вибрали, місце, яке ви шукаєте, посилання, яким ви ділитеся: щось відбувається онлайн лише тому, що ви про це попросили. Ніщо зі створеного вами не залишає пристрій, якщо ви самі це не надішлете або не ввімкнете функцію, яка це робить, як-от Sync. Застосунок запитує, перш ніж завантажити на пристрій модель ШІ, а Lolly Design System Setup запитує, перш ніж отримати шрифт від Google. Ніхто не підслуховує. Перейдіть в офлайн, і все, що ви маєте, працюватиме далі. **Свобода солодка.**

<!--i:eti-checklist-->
## Що можна перевірити вже сьогодні

::: cards
- <!--i:eti-lock--> **[Ваші файли залишаються у вас](/info/privacy.html)** Без облікового запису й без аналітики. Політика конфіденційності перелічує кожен запит, який може зробити застосунок.
- <!--i:eti-stamp--> **[Звідки взявся файл](/info/content-credentials-identity.html)** Експорти типово підписуються Content Credentials, а попередні Content Credentials зберігаються.
- <!--i:eti-search--> **[Приховані дані у файлі](/info/verify-yourself.html)** Перегляньте місце зйомки, імена та правки всередині фото або PDF, а потім видаліть їх.
- <!--i:eti-sparkles--> **[Що створив ШІ](/info/ai-features.html)** Зображення, які генерує Lolly, позначені як створені ШІ.
- <!--i:eti-award--> **[Чию роботу ви використали](/info/creative-rights.html)** Lolly записує ліцензію кожного джерела й перелічує, кого треба вказати.
- <!--i:eti-globe--> **[Що бачить сервер](/info/server-surface.html)** Кожен сервіс, що він отримує і як довго зберігає дані.
:::

<!--i:eti-stamp-->
## Перевірте будь-який файл

Перетягніть файл у [Lolly Verify](/#/verify). Перевірка виконується на вашому пристрої.

![Lolly Verify із зображенням бурі, створеним ШІ. Content Credentials не пошкоджено, файл не змінено](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

Кожен результат пояснює сторінка [Що перевіряє Lolly Verify](/info/what-verify-checks.html).

<!--i:eti-building-->
## Коли сервером керує ваша організація

Сервер Lolly Work веде журнал аудиту входів та інших контрольованих дій, наприклад погоджень. Він також записує, які версії застосунку підключаються, а поки ви в системі, то й з яких пристроїв. Дані про використання містять ідентифікатори інструментів і формати файлів, але ніколи не те, що ви вводите, і ваша організація може їх вимкнути. Застосунок повідомляє про це під час підключення. Див. [Телеметрія та дашборди](/info/work-telemetry.html).

<!--i:eti-search-->
## Усі посібники

::: cols
## Ваші файли й дані

- [Політика конфіденційності](/info/privacy.html)
- [Перевірте самі](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Творчі права та кредити](/info/creative-rights.html)
- [Переносьте роботу в Lolly і з Lolly](/info/data-transfer.html)
- [Суверенітет вмісту](/info/content-sovereignty.html)

## У що ми віримо

- [Принципи](/info/tenets.html)
- [Наша позиція щодо ШІ](/info/ai-stance.html)
- [Вхідні дані, а не імітація](/info/input-not-impersonation.html)
- [Lolly без ШІ](/info/without-ai.html)
- [Інклюзивний дизайн](/info/inclusive-design.html)
- [Угода, на яку ми не погоджувались](/info/status-quo.html)
- [Беатріс Ворд](/info/beatrice-warde.html)
- [На плечах велетнів](/info/shoulders-of-giants.html)

## Для оцінки безпеки

- [Безпека та перевірка](/info/security.html)
- [Модель загроз](/info/threat-model.html)
- [Серверні частини](/info/server-surface.html)
- [Безпека платформи Lolly Work](/info/work-security-platform.html)
- [Де зберігаються дані](/info/work-data-lifecycle.html)
- [Маркування ШІ та Закон ЄС про ШІ](/info/eu-ai-act.html)
- [Усі формати, які читає Lolly](/info/parser-inventory.html)
- [Докази ШІ в Lolly Verify](/info/verify-ai-evidence.html)
- [Інженерія Content Credentials](/info/content-credentials-engineering.html)
:::

---

Lolly має [відкритий код](https://github.com/lolly-tools/lolly), і випущена версія залишається безкоштовною. Ліцензії описано на сторінці [Як Lolly порівнюється](/info/positioning.html).

**Ми створили Lolly для себе.** SUSE потребувала тисяч файлів у стилі бренду, створених без передавання будь-чого зовнішнім сервісам. Тож ми створили інструмент, який робить усе це на пристрої, і випустили його з відкритим кодом, як і все інше, що ми робимо. Ми продовжуємо його підтримувати, бо користуємося ним щодня. **Жодних зобов'язань:** усе тут працює з нами чи без нас.

Якась сторінка не відповідає коду? [Створіть звернення](https://github.com/lolly-tools/lolly/issues), і ми виправимо помилку.
