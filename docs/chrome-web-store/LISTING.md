# Chrome Web Store copy

## English

**Title** VueSift: Vue Inspector & State Editor

**Summary** Find Vue 2/3 components in iframes and compatible production builds. Edit live state and undo.

**Description**

Inspect the Vue app already running in Chrome. VueSift finds live Vue 2 and Vue 3 components directly, including in compatible production builds, without rebuilding the app or relying on the Vue DevTools panel.

On a legacy portal, InstaVue showed `No Vue apps detected` for the target iframe. VueSift found its components and let the developer edit their state.

- Search by component name or frame URL. Highlight an iframe or pick it on the page from the side panel.
- Inspect props, data, setup and computed. Edit supported values as JSON, see the result and undo the last edit while it is still current.
- Grant access to an iframe on another origin when needed. Inspected state stays in your browser.

Production builds must retain the runtime references needed for discovery. Computed and values that cannot safely round-trip through JSON are read-only. Reactive edits can trigger app effects, and parent renders can overwrite props.

## Русский

**Название** VueSift: инспектор компонентов Vue

**Краткое описание** Находите компоненты Vue 2/3 в iframe и совместимых production-сборках. Меняйте состояние с отменой.

**Описание**

Проверяйте Vue-приложение, которое уже открыто в Chrome. VueSift ищет компоненты напрямую в работающем приложении, в том числе в совместимых production-сборках. Пересборка и панель Vue DevTools для этого не нужны.

В одном legacy-портале InstaVue показал `No Vue apps detected` для нужного iframe. VueSift нашёл его компоненты и позволил редактировать их состояние.

- Ищите компоненты по имени или URL фрейма. Подсветите нужный iframe или выберите его на странице из боковой панели.
- Смотрите props, data, setup и computed. Меняйте поддерживаемые значения через JSON, проверяйте результат и отменяйте последнюю правку, пока её значение актуально.
- При необходимости отдельно разрешите доступ к iframe на другом домене. Данные инспекции остаются в браузере.

Для поиска компонентов production-сборка должна сохранить ссылки на экземпляры. Вычисляемые свойства и значения без безопасного JSON-представления доступны для чтения. Правки могут запускать обработчики приложения, а родительский компонент может перезаписать props.

## Metadata notes

English targets Vue developers globally. Russian is the secondary localization. Discovery, edit and undo were verified with production Vue 2 and Vue 3 runtimes in nested test iframes using a browser fixture with mocked Chrome transport. Use actual installed-extension screenshots for submission. See [search evidence](../research/search-intent.md) and [validation](../../VALIDATION.md).
