# Конкуренты и альтернативы

Проверены первичные страницы, Chrome Web Store и репозитории. Кроме отдельно описанного локального стенда, чужие расширения не проходили сравнительный тест. Ниже подтверждены заявления разработчиков, а не полная совместимость на практике.

| Продукт | Пересечение с нашим инспектором | iframe |
| --- | --- | --- |
| [Официальный Vue DevTools](https://devtools.vuejs.org/getting-started/features) | Дерево, просмотр/редактирование state, несколько приложений, Pinia, timeline. Для Vue 2 предусмотрен отдельный [v6](https://devtools.vuejs.org/guide/browser-extension). | В [v9.0.0-beta.0](https://github.com/vuejs/devtools/releases) заявлены per-frame runtime, frameId/documentId и изоляция iframe/microfrontend. Это beta, не проверка текущей стабильной версии из магазина. |
| [Vue Inspector](https://chromewebstore.google.com/detail/vue-inspector/gedidpmdbpfhefljmlhhpohnjjanlcbn) | Самый близкий: дерево компонентов, редактирование props, Pinia JSON tree/text, undo/redo, избранные компоненты, overlay и панель DevTools. | В проверенных материалах нет явного подтверждения всех вложенных iframe и разных origin. |
| [InstaVue](https://chromewebstore.google.com/detail/instavue-debug-vuejs-app/nbkmhgpijnbbmfdjpmnebmgkdoiocglc) | Список компонентов, просмотр данных, изменение свойств, закрепление и фильтры. Заявлена работа с production. [Открытый исходник](https://github.com/instavue-dev/instavue-chrome-ext). | Полное сканирование iframe не подтверждено. |
| [HoverComp Dev Inspector](https://chromewebstore.google.com/detail/hovercomp-dev-inspector/hmcjejkekoikbcgailddffaelcklomah) | Инспекция при наведении, иерархия и reactive data Vue 2/3, заявлено live editing; также другие UI-фреймворки. | Не подтверждено; глубину редактирования Vue props нужно проверить отдельно. |
| [Vue force dev](https://chromewebstore.google.com/detail/vue-force-dev/oohfffedbkbjnbpbbedapppafmlnccmb) | Смежный инструмент для использования обычных Devtools с online/production-приложениями. [Репозиторий](https://github.com/hzmming/vue-force-dev). | Не подтверждено. |
| [Vue Devtools Unlocker](https://chromewebstore.google.com/detail/vue-devtools-unlocker/fbihgkimpchlnlcnbffhbpcghafemopa) | Смежный инструмент обнаружения runtime и доступа через обычные Devtools; заявлены Vue 2/3 и Pinia. | Не подтверждено. |

## Вывод

Базовая идея уже занята. Нельзя обещать, что только наш продукт поддерживает iframe: официальный проект развивает эту возможность, а отсутствие заявления у конкурента не доказывает отсутствие функции.

Потенциальная ниша: компактный popup, Vue 2 и 3 вместе, явно показанные фреймы, ручной JSON-редактор с проверкой фактического результата и отменой. Vue Inspector уже перекрывает часть этого предложения. Отличие ещё предстоит подтвердить одинаковым сравнительным тестом: вложенные/сменяющиеся iframe, разные origin, SPA-навигация, смешанные версии Vue, открытый Shadow DOM.

Название Vue Inspector уже используется. Текущий бренд нашего проекта: VueSift; дескриптор: Vue State Inspector; отдельная проверка названия/товарного знака не проводилась.
