# Конкуренты и альтернативы

Источники проверены 17 декабря 2026 года. Версии и заявленные возможности сверены с Chrome Web Store, документацией и исходниками.

Основатель начал делать VueTweak, когда не смог найти приложение внутри iframe в старом портале. На скриншоте InstaVue видно `No Vue apps detected`, на скриншотах прототипа из того же портала видны найденные компоненты и редактор состояния. По словам основателя, Vue Devtools Unlocker тоже не показал нужное дерево.

| Продукт | Как работает и где пересекается с VueTweak |
| --- | --- |
| Официальный Vue DevTools | Полноценные инструменты разработки с деревом, state, Pinia и timeline. Основная версия 8.2.1 в Chrome Web Store поддерживает Vue 3. [Версия v6](https://blog.vuejs.org/posts/vue-3-as-the-new-default) поддерживала Vue 2 и 3 одновременно. В предварительной ветке v9 появился транспорт по tabId, frameId и documentId для iframe и микрофронтендов. [Основная версия](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd), [совместимость](https://devtools.vuejs.org/guide/browser-extension), [изменения v9](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0), [v9.0.0-rc.2](https://github.com/vuejs/devtools/releases/tag/v9.0.0-rc.2), [v9.0.0-rc.6](https://github.com/vuejs/devtools/releases/tag/v9.0.0-rc.6). |
| InstaVue | Версия 2.4 в магазине заявляет инспекцию и редактирование в production. Опубликованный разработчиком код, восстановленный из v2.3, показывает обход DOM и открытых Shadow DOM по `__vue__` для Vue 2 без хука Vue DevTools. Восстановленный popup запускает обход в основном документе через `tabId`. Поведение вложенных iframe в актуальной 2.4 отдельно не проверялось. [Магазин](https://chromewebstore.google.com/detail/instavue-debug-vuejs-app/nbkmhgpijnbbmfdjpmnebmgkdoiocglc), [исходники](https://github.com/instavue-dev/instavue-chrome-ext), [вызов Chrome API](https://github.com/instavue-dev/instavue-chrome-ext/blob/main/public/popup.js). |
| Vue Devtools Unlocker | Версия 1.2.0 включает хук Vue DevTools на работающей странице, чтобы приложение появилось в официальной панели. Заявлены Vue 2/3 и доступ к Pinia, когда экземпляр Pinia есть в рантайме. [Документация](https://vue-devtools-unlocker.vercel.app/guide/what-is-it.html), [магазин](https://chromewebstore.google.com/detail/vue-devtools-unlocker/fbihgkimpchlnlcnbffhbpcghafemopa). |
| Vue Inspector | Дерево компонентов, [редактирование props](https://vue-inspector.dev/docs/props/general), редактор Pinia с отменой и повтором изменений в JSON, избранное, оверлей и панель DevTools. [Магазин](https://chromewebstore.google.com/detail/vue-inspector/gedidpmdbpfhefljmlhhpohnjjanlcbn). |
| Vue Inspector Pro | Заявлены офлайн-просмотр дерева компонентов, состояния, props и computed для Vue 2 и 3. [Магазин](https://chromewebstore.google.com/detail/vue-inspector-pro/ehibkhmgidlhdoajcokijofpccpaaipd). |
| HoverComp Dev Inspector | Инспекция при наведении, иерархия и реактивные данные Vue 2/3. Заявлено редактирование на странице. [Магазин](https://chromewebstore.google.com/detail/hovercomp-dev-inspector/hmcjejkekoikbcgailddffaelcklomah). |
| Vue force dev | Включает обычные Vue Devtools для работающих production-приложений. [Исходники](https://github.com/hzmming/vue-force-dev), [магазин](https://chromewebstore.google.com/detail/vue-force-dev/oohfffedbkbjnbpbbedapppafmlnccmb). |

## Где помогает VueTweak

На одной странице могут работать Vue 2 и Vue 3 во вложенных iframe. В боковой панели VueTweak можно выбрать нужный фрейм прямо на странице, найти компонент и изменить поддерживаемое значение в props, data или setup. Расширение показывает фактический результат и позволяет отменить правку, пока значение не изменилось. Поиск работает без панели Vue DevTools и без пересборки, если Chrome разрешает доступ к документу и в сборке сохранились ссылки на экземпляры. [Архитектура VueTweak](../architecture.md).

Сценарий знаком и другим разработчикам. В Vue DevTools сообщали о [пропущенных приложениях в iframe](https://github.com/vuejs/devtools/issues/687) и [фреймах на другом домене](https://github.com/vuejs/devtools/issues/984). Обе задачи вошли в изменения v9. В демонстрации стоит показывать весь путь от выбора фрейма до отмены правки.

## Что проверили до переименования

В установленном Chrome прототип показал 91 компонент на том самом портале. В отдельном браузерном тесте с production-версиями Vue 2.7.16 и Vue 3.5.47 расширение обнаружило четыре компонента во вложенных iframe. После правки и отмены значения на странице обновились. Вызовы Chrome API в этом тесте имитировались. [Валидация](../../VALIDATION.md).

Сравнения в одинаковых условиях не было. Для него нужны вложенные и сменяющиеся iframe, разные источники (origin), SPA-навигация, смешанные версии Vue и открытый Shadow DOM. [Выбор названия и ограничения исследования](search-intent.md).
