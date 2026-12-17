# VueSift: Vue Inspector & State Editor

1. Unzip this archive.
2. Open chrome://extensions and turn on Developer mode.
3. Click Load unpacked and choose the folder containing manifest.json.
4. Open your application and click the VueSift icon.

Select a frame/component, open a props/data/setup field, enter JSON and save manually. Strings need double quotes. Undo restores the previous value while it is still current. History lasts until the popup closes. Other-origin frames may need their own Allow host click.

Vue 2/3 discovery depends on runtime references exposed by the app. Some production builds and closed Shadow DOM cannot be inspected. Parent renders may overwrite props. Reactive edits can trigger the application's own effects. The extension does not change source code or server permissions.

## По-русски

Распакуй ZIP → chrome://extensions → Режим разработчика → Загрузить распакованное расширение → выбери папку с manifest.json. Затем открой приложение и нажми иконку VueSift. Перезагрузка страницы для сканирования не нужна.

Выбери компонент и поле, введи JSON и сохрани. Строки вводятся в двойных кавычках. Отмена доступна до закрытия popup, если приложение не успело изменить значение. Дополнительный доступ к другому домену iframe предоставляется отдельно.
