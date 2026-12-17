# Конкуренты и альтернативы

Источники проверены 17 декабря 2026 года. Версии и заявленные возможности сверены с Chrome Web Store, документацией и исходниками.

В legacy-портале InstaVue вывел `No Vue apps detected` для нужного iframe. На скриншотах VueSift из того же приложения видны найденные компоненты и редактор состояния.

| Продукт | Как работает и где пересекается с VueSift |
| --- | --- |
| Официальный Vue DevTools | Полноценные инструменты разработки с деревом, state, Pinia и timeline. Основная версия в Chrome Web Store 8.2.1 поддерживает Vue 3, для Vue 2 выпускается отдельная версия v6. В предварительной ветке v9 появился транспорт по tabId, frameId и documentId для iframe и микрофронтендов. [Основная версия](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd), [совместимость](https://devtools.vuejs.org/guide/browser-extension), [изменения v9](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0), [v9.0.0-rc.2](https://github.com/vuejs/devtools/releases/tag/v9.0.0-rc.2). |
| InstaVue | Версия 2.4 в магазине заявляет инспекцию и редактирование в production. Опубликованный разработчиком код, восстановленный из v2.3, показывает обход DOM и открытых Shadow DOM по `__vue__` для Vue 2 без хука Vue DevTools. Восстановленный popup запускает обход в основном документе через `tabId`. Поведение вложенных iframe в актуальной 2.4 отдельно не проверялось. [Магазин](https://chromewebstore.google.com/detail/instavue-debug-vuejs-app/nbkmhgpijnbbmfdjpmnebmgkdoiocglc), [исходники](https://github.com/instavue-dev/instavue-chrome-ext), [вызов Chrome API](https://github.com/instavue-dev/instavue-chrome-ext/blob/main/public/popup.js). |
| Vue Devtools Unlocker | Версия 1.2.0 включает хук Vue DevTools на работающей странице, чтобы приложение появилось в официальной панели. Заявлены Vue 2/3 и доступ к Pinia, когда экземпляр Pinia есть в рантайме. [Документация](https://vue-devtools-unlocker.vercel.app/guide/what-is-it.html), [магазин](https://chromewebstore.google.com/detail/vue-devtools-unlocker/fbihgkimpchlnlcnbffhbpcghafemopa). |
| Vue Inspector | Дерево компонентов, редактирование props, Pinia JSON tree/text, undo/redo, избранное, overlay и панель DevTools. [Магазин](https://chromewebstore.google.com/detail/vue-inspector/gedidpmdbpfhefljmlhhpohnjjanlcbn). |
| HoverComp Dev Inspector | Инспекция при наведении, иерархия и реактивные данные Vue 2/3. Заявлено редактирование на странице. [Магазин](https://chromewebstore.google.com/detail/hovercomp-dev-inspector/hmcjejkekoikbcgailddffaelcklomah). |
| Vue force dev | Включает обычные Vue Devtools для работающих production-приложений. [Исходники](https://github.com/hzmming/vue-force-dev), [магазин](https://chromewebstore.google.com/detail/vue-force-dev/oohfffedbkbjnbpbbedapppafmlnccmb). |

## Где VueSift помогает

Когда Vue DevTools не показывает приложение, VueSift может найти экземпляры непосредственно в запущенном Vue 2/3. Он отдельно сканирует доступные документы, позволяет выбрать iframe на странице и редактировать поддерживаемые props, data и setup с локальной отменой. Это работает без пересборки приложения, если в production сохранились нужные ссылки. InstaVue тоже ищет экземпляры напрямую, а v9 официального DevTools уже развивает поддержку iframe, поэтому позиционирование строится на сочетании возможностей. [Архитектура VueSift](../architecture.md).

В том же приложении владелец сообщил, что Unlocker не показал нужное дерево iframe. VueSift в установленном Chrome показал 91 компонент. Отдельно браузерный тест с production-версиями Vue 2.7.16 и Vue 3.5.47 обнаружил четыре компонента во вложенных iframe и подтвердил, что правка и отмена меняют отрисованное значение. В этом тесте вызовы Chrome API имитировались. Сравнительного теста с конкурентами в одинаковых условиях не было. [Валидация](../../VALIDATION.md).

Vue Inspector остаётся близкой альтернативой. Для сравнения нужны одинаковые сценарии с вложенными и сменяющимися iframe, несколькими origin, SPA-навигацией, смешанными версиями Vue и открытым Shadow DOM. Бренд проекта VueSift, дескриптор Vue State Inspector. Отдельной проверки товарного знака не проводилось.
