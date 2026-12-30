# Початок

Відкрийте готову роботу, змініть слова й експортуйте власну версію. Обліковий запис не потрібен.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Більше прикладів](/info/examples.html) · [Створіть свій перший файл крок за кроком](/info/make-something.html) · [Що таке Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Додайте свій бренд

lolly.tools відкривається в [Lolly Demo](/info/lolly-demo.html), зразковій дизайн-системі. Налаштуйте власну, і всі інструменти використовуватимуть ваші кольори, шрифти й логотип.

![Кімната Colours у Lolly Design System Setup для нової дизайн-системи: один живий зразок кольору, одне поле й усе для першого рішення](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Відкрийте [Lolly Design System Setup](/#/start) і почніть із того, що маєте:

- <!--i:palette--> **Один колір.** Виберіть основний колір. Lolly створить із нього палітру зі світлим і темним виглядом.
- <!--i:upload--> **Файл токенів.** **Додати з…** приймає файл токенів із Penpot або Tokens Studio, SVG чи пакет `LollyBrand`.
- <!--i:pentool--> **Готовий дизайн.** У Lolly Design виберіть **Імпортувати дизайн** і відкрийте [файл Figma, Penpot, Illustrator, InDesign або PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Брендбук.** [Від брендбуку до дизайн-системи](/info/onboard-a-brand.html) охоплює всю айдентику.

Одного кольору вже достатньо. Усі розділи пояснює [Lolly Design System Setup](/info/brand-studio.html).

::: details Перегляньте, перемкніть і поширте дизайн-систему
- **Активна система** показана в розділі **Налаштування → Система дизайну**.
- **Перемкнути її** можна в розділі **Налаштування → Уподобання → Дизайн-системи**. Організація може мати кілька. Можливі схеми порівнює сторінка [Архітектури брендів](/info/brand-architectures.html).
- **Поширюйте** дизайн-систему як файл `LollyBrand`. Колега імпортує файл і отримає ті самі кольори, шрифти й правила.
- **Керована дизайн-система** надходить від вашої організації й має замок. Щоб редагувати її, створіть копію.

![Вкладка «Система дизайну» в Налаштуваннях: активна дизайн-система у вигляді обкладинки й сторінок](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Для розробників: зберіть пакет бренду з командного рядка
`ingest:brand` читає `tokens.json`, папку наборів токенів із `$metadata.json` або архів `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` реєструє бренд як профіль і збирає його каталог. Щоб використовувати новий пакет, запускайте команди з `LOLLY_PROFILE=acme`. Див. [Конфігурація](/info/configuration.html) та [Дизайн-токени](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Імпортуйте те, що вже маєте

- <!--i:pentool--> **Дизайни** відкриваються в Lolly Design, а їхні текст і шари можна редагувати. Усі формати перелічує [Імпорт дизайну](/info/design-import.html).
- <!--i:document--> **Презентації.** Перетягніть файл PowerPoint і використовуйте його слайди або [перенесіть усю презентацію у свою дизайн-систему](/info/rebrand.html).
- <!--i:layers--> **Дані.** Вставте таблицю або перетягніть файл CSV, щоб заповнити діаграму, програму чи набір квитків.

Файли читаються на вашому пристрої. Вебсайт також може [відкрити файл у Lolly з посилання](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Створюйте багато, діліться й автоматизуйте

Один постер і чотири рядки в таблиці:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Створіть файл для кожного рядка** в [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Поділіться посиланням**, яке відкриває ту саму роботу на іншому екрані, або [задайте, що можуть змінювати інші](/info/create-a-tool.html).
- <!--i:download--> **Експортуйте** для друку, екрана або відео. Розміри й формати описує [Експорт файлу](/info/exporting.html).
- <!--i:cpu--> **Автоматизуйте** за допомогою [ШІ-асистента](/info/collaborating-with-agents.html), [командного рядка](/info/cli.html) або [MCP](/info/mcp.html).
