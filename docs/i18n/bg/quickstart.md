# Начало

Отвори готова работа, смени думите и експортирай своята. Не ти трябва акаунт.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Още примери](/info/examples.html) · [Направи първия си файл, стъпка по стъпка](/info/make-something.html) · [Какво е Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Добави своята марка

lolly.tools се отваря с [Lolly Demo](/info/lolly-demo.html), примерна дизайн система. Настрой своята и всеки инструмент ще използва твоите цветове, шрифтове и лого.

![Стаята Colours на Lolly Design System Setup при нова дизайн система: един жив чип, едно поле и цялото първо решение](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Отвори [Lolly Design System Setup](/#/start) и започни с това, което имаш:

- <!--i:palette--> **Един цвят.** Избери основния си цвят. Lolly прави от него палитра със светъл и тъмен вид.
- <!--i:upload--> **Файл с токени.** **Добавяне от…** приема файл с токени от Penpot или Tokens Studio, SVG или пакет `LollyBrand`.
- <!--i:pentool--> **Завършен дизайн.** В Lolly Design избери **Импортирай дизайн** и отвори [файл от Figma, Penpot, Illustrator, InDesign или PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Насоки за марката.** [От насоки за марката до дизайн система](/info/onboard-a-brand.html) обхваща цяла идентичност.

Можеш да спреш и след един цвят. [Lolly Design System Setup](/info/brand-studio.html) обяснява всеки раздел.

::: details Виж, смени и сподели дизайн система
- **Виж активната** в **Настройки → Дизайн система**.
- **Смени я** в **Настройки → Предпочитания → Дизайн системи**. Една организация може да има няколко. [Архитектури на марката](/info/brand-architectures.html) сравнява възможните подредби.
- **Сподели** дизайн система като файл `LollyBrand`. Колега импортира файла и получава същите цветове, шрифтове и правила.
- **Управляваната дизайн система** идва от организацията ти и има катинар. За да я редактираш, направи копие.

![Разделът „Дизайн система“ в Настройки: активната дизайн система като корица и страници](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details За разработчици: създай пакет на марката от командния ред
`ingest:brand` чете `tokens.json`, папка с набори от токени и `$metadata.json` или архив `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` регистрира марката като профил и създава каталога ѝ. Стартирай с `LOLLY_PROFILE=acme`, за да използваш новия пакет. Вж. [Конфигурация](/info/configuration.html) и [Дизайн токени](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Внеси това, което вече имаш

- <!--i:pentool--> **Дизайни** се отварят в Lolly Design, а текстът и слоевете им остават редактируеми. [Импортиране на дизайн](/info/design-import.html) изброява всеки формат.
- <!--i:document--> **Презентации.** Пусни файл от PowerPoint и използвай слайдовете му или [пренеси цялата презентация в дизайн системата си](/info/rebrand.html).
- <!--i:layers--> **Данни.** Постави таблица или пусни CSV файл, за да попълниш диаграма, програма или комплект билети.

Файловете ти се четат на устройството ти. Уебсайт също може да [отвори файл в Lolly от връзка](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Създавай много, споделяй и автоматизирай

Един плакат и четири реда в таблица:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Направи по един файл за всеки ред** в [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Сподели връзка**, която отваря същата работа на друг екран, или [задай какво могат да променят другите](/info/create-a-tool.html).
- <!--i:download--> **Експортирай** за печат, екран или видео. [Експорт на файл](/info/exporting.html) обхваща размерите и форматите.
- <!--i:cpu--> **Автоматизирай** с [AI асистент](/info/collaborating-with-agents.html), [командния ред](/info/cli.html) или [MCP](/info/mcp.html).
