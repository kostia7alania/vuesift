# Chrome Web Store copy

## English

**Title** VueTweak: Vue Inspector & State Editor

**Summary** Inspect and edit Vue 2 and 3 in dev and production, even in nested iframes. Undo state changes without reloading the page.

**Description**

Find Vue 2 and Vue 3 components in nested iframes without rebuilding the app. VueTweak works directly with the running page, including production builds that retain references to component instances.

I built VueTweak to debug an embedded app in a legacy portal when my usual tools missed its iframe. You can use the inspector even when the Vue DevTools panel is unavailable.

- Open Inspector, choose Pick frame and click inside the iframe. Or search by frame URL or component name. Use Show all frames to check access and grant permission for another site if needed.
- Inspect props, data, Vue 3 setup state and read-only computed values. Toggle a boolean or edit a supported value as JSON. Check the result on the page.
- Hover over a component to see where it renders. Search state by key, path or value. Copy a path or value, pin a field, or send the selected instance to the frame’s Console.
- Use Undo in the same popup or side panel to restore the previous value while the current value still matches your edit.

Inspection and editing run locally without telemetry. The app can overwrite props or send requests in response to an edit. Undo restores only the field value.

## Русский

**Название** VueTweak: инспектор Vue и редактор состояния

**Краткое описание** Меняй состояние Vue 2 и 3 в DEV и PROD, даже во вложенных iframe. Проверяй результат и отменяй правки без перезагрузки страницы.

**Описание**

Найди компоненты Vue 2 и Vue 3 во вложенных iframe без пересборки приложения. VueTweak работает прямо на открытой странице, в том числе в production-сборках, где сохранились ссылки на экземпляры компонентов.

Я сделал VueTweak, когда отлаживал встроенное приложение на старом портале. Привычные инструменты пропускали нужный iframe. Инспектор работает даже без панели Vue DevTools.

- Нажми Инспектор → Выбрать фрейм и кликни внутри iframe. Можно искать по адресу фрейма или имени компонента. Включи Показать все фреймы, чтобы проверить доступ и при необходимости разрешить его для другого сайта.
- Посмотри props, data, setup в Vue 3 и вычисляемые свойства. Измени значение флажком или через JSON и проверь результат на странице. Вычисляемые свойства доступны только для чтения.
- Наведи курсор на компонент, чтобы подсветить его на странице. Ищи поля по ключу, пути и значению. Закрепи поле. Когда снова откроешь окно на том же компоненте, увидишь его текущее значение. Можно скопировать значение или путь, а сам компонент передать в консоль фрейма.
- Нажми Отменить изменение в том же окне или боковой панели. Предыдущее значение можно вернуть, пока текущее совпадает с твоей правкой.

VueTweak работает локально, без телеметрии. Приложение может перезаписать props или отправить запрос в ответ на правку. Отмена вернёт только значение поля.

## Metadata notes

**Descriptor** Vue Component Inspector & State Editor

**Tagline** Inspect. Tweak. See it live.

**Support** Vue 2 & 3 in DEV and PROD. Even in nested iframes.

[English landing page](https://kostia7alania.ru/tools/vuetweak/) · [Русская страница](https://kostia7alania.ru/tools/vuetweak/ru/)

English is the primary discovery hypothesis. Russian is the secondary localization. The production Vue 2 and Vue 3 browser test used simulated Chrome extension APIs. Cross-origin access needs a separate installed-extension check. Use real screenshots from a test app for submission. See [search evidence](../research/search-intent.md) and [validation](../../VALIDATION.md).
