# Chrome Web Store copy

## English

**Title:** VueSift: Vue Inspector & State Editor

**Summary:** Inspect Vue 2 and Vue 3 components across frames. Edit props and reactive state with JSON, then undo local changes.

**Description:**

Find the component. Inspect the state.

VueSift is an independent Vue component inspector for Chrome. Open the popup, find a component in the page or its permitted iframe, then inspect props, data, setup state and computed values.

- Discover Vue 2 and Vue 3 components, nested frames and open Shadow DOM.
- Search by component name or frame URL.
- Edit supported props, data and setup values as JSON.
- Undo local edits while the previous change is still current.
- Read the actual post-edit result when the app rejects or transforms a value.
- Grant access to another iframe origin only when you need it.

Edits apply to the running instance. Parent renders can overwrite props. Computed and values that cannot round-trip through JSON are available for inspection only. Some production Vue builds do not expose the references needed for discovery. Closed Shadow DOM and functional components without instances are not covered.

No remote backend or telemetry. Inspect only applications you are permitted to debug. Reactive edits can trigger the application's own effects.

VueSift is not affiliated with or endorsed by the official Vue DevTools project. The promo artwork is an illustration; actual screenshots must be captured from the installed extension before submission.

## Русский

**Название:** VueSift: инспектор компонентов Vue

**Краткое описание:** Находите компоненты Vue 2 и Vue 3 во фреймах. Редактируйте props и state через JSON с отменой изменений.

**Описание:**

Найди компонент. Посмотри его состояние.

VueSift показывает компоненты Vue 2 и Vue 3 на странице и в доступных вложенных iframe. Выбери компонент, посмотри props, data, setup и computed. Поддерживаемые значения можно изменить через JSON и вернуть отменой.

Поиск работает по имени компонента и URL фрейма. Для iframe на другом домене доступ предоставляется отдельно. Приложение может перезаписать props, а reactive-правка может запустить его обработчики. Некоторые production-сборки не предоставляют нужные runtime-ссылки. Computed, циклы, функции и другие значения без безопасного JSON-представления доступны только для просмотра.

Расширение не отправляет state на внешние серверы, не содержит телеметрии и не изменяет исходники или серверные разрешения. VueSift не связан с официальным проектом Vue DevTools.

## Metadata notes

Primary audience: developers debugging Vue applications. Global English discovery is the working audience; Russian is the secondary localization. This is not paid-ad targeting.

Search categories supported by Google evidence: Vue devtools, Vue inspector, Vue component inspector. Title and copy describe actual capabilities, without repeated keyword lists, installs/ratings, or universal production/iframe claims. See [research](../docs/research/search-intent.md).
