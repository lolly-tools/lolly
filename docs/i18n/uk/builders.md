# Lolly для розробників

Створюйте файли Lolly з посилання, скрипту, командного рядка або через агента ШІ.

::: try attendance-bars
:::

Це посилання відкриває діаграму з вашими числами:

```
https://lolly.tools/t/chart?chartType=bar&data=City,Day,Night%0ABrisbane,4200,6100%0ADubai,3900,6800
```

<!--i:eti-train-->
## Чотири способи почати

::: cards
- <!--i:eti-link--> **[Посилання](/info/url-mode.html)** В адресі можна вказати кожне поле інструмента. Без встановлення й без облікового запису.
- <!--i:eti-keyboard--> **[Командний рядок](/info/cli.html)** Рендеріть один файл або цілу папку файлів у скрипті чи під час збірки.
- <!--i:eti-chat--> **[Агент ШІ](/info/mcp.html)** Підключіть асистента й попросіть діаграму, бейдж або презентацію.
- <!--i:eti-building--> **[Сервер вашої організації](/info/work-automation-api.html)** Надсилайте завдання до Lolly Work API і забирайте файли.
:::

Усі способи використовують ті самі інструменти, тож скрипт і людина отримують однаковий файл.

<!--i:eti-hammer-->
## Створіть власний інструмент

Інструмент – це папка зі списком вхідних даних, шаблоном і невеликим CSS. Форму, попередній перегляд і меню експорту малює Lolly.

::: steps
- <!--i:eti-pen-tool--> **[Створіть інструмент](/info/authoring-tools.html)** Пройдіть посібник із робочим прикладом.
- <!--i:eti-chat--> **[Або попросіть агента](/info/agents-make-tools.html)** Агент пише інструмент, перевіряє файли й пакує їх, щоб ви могли їх відкрити.
- <!--i:eti-file-plus--> **[Додайте шаблони](/info/tool-starters.html)** Дайте людям готові приклади, з яких можна почати.
:::

<!--i:eti-search-->
## Усі посібники

::: cols
## Посилання й агенти

- [Отримайте зображення за вебадресою](/info/render-from-url.html)
- [Посилання, що щось роблять під час відкриття](/info/url-export.html)
- [Посилання на місця в застосунку](/info/url-app-links.html)
- [Агенти ШІ](/info/ai-agents.html)
- [Редагуйте відкритий документ з агентом](/info/open-document-agents.html)
- [Запросіть агента до спільного документа](/info/work-document-agents.html)
- [Почніть із мети роботи](/info/visual-intent.html)
- [Навички бренду](/info/brand-skills.html)

## Командний рядок

- [Рендеринг через CLI](/info/cli-rendering.html)
- [Файли](/info/cli-files.html)
- [Презентації](/info/cli-decks.html)
- [Пакети й завдання](/info/cli-automation.html)
- [Перевірте перед публікацією](/info/production-checks.html)
- [Підписуйте з термінала](/info/cli-signing.html)
- [Застосунок для термінала](/info/tui.html)

## Файли дизайн-системи

- [Дизайн-токени](/info/design-tokens.html)
- [Робочі процеси з токенами](/info/token-workflows.html)
- [Пакети бренду](/info/brand-pack.html)
- [Ресурси](/info/authoring-assets.html)
- [Імпорт дизайну](/info/design-import.html)
- [Налаштуйте дизайн-систему](/info/brand-studio.html)

## Lolly Work

- [API](/info/work-api.html)
- [Командний рядок lw](/info/work-cli.html)
- [Системи навчання](/info/learning-integration.html)
- [Вивантаження з продовженням](/info/work-resumable-uploads.html)

## Як побудовано Lolly

- [Архітектура](/info/overview.html)
- [Обмеження](/info/constraints.html)
- [Детермінізм](/info/determinism.html)
- [Відтворюваність](/info/reproducibility.html)
- [Отримати вихідний код](/info/contributing-setup.html)
- [Посібник зі збірки](/info/build-guide.html)
- [Профілі та конфігурація](/info/configuration.html)
- [Модель загроз](/info/threat-model.html)

## Довідка

- [Host API](/info/host-api.html)
- [Маніфест інструмента](/info/tool-manifest.html)
- [Зарезервовані параметри URL](/info/url-parameters.html)
- [Довідник CLI](/info/cli-reference.html)
- [Передавання даних](/info/data-transfer.html)
- [Глосарій](/info/glossary.html)
:::
