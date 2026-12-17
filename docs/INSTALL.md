# Install VueSift

| Published release | Source checkout |
| --- | --- |
| Unzip the release ZIP | Run `npm ci`, then `npm run build` |
| Select its folder containing `manifest.json` | Select `.output/chrome-mv3` |

Use Chrome 111 or newer. Open `chrome://extensions` → **Developer mode** → **Load unpacked**. Then open your application and click VueSift. Do not select the source repository root. For watched development, use `npm run dev` and load `.output/chrome-mv3-dev` instead.

The WXT/Nuxt UI build passes local checks; installed-Chrome permissions and HMR are checked separately.

Select a frame/component → open a props/data/setup field → enter JSON → save manually. Strings need double quotes. Undo works while the current value still matches; its history ends when the popup closes. Other-origin frames can require an **Allow host** click. Scanning itself does not require refreshing the application page.

Vue discovery depends on runtime references. Some production builds and closed Shadow DOM are unavailable. Parent renders may overwrite props; edits can trigger application effects. VueSift does not change source code or server permissions.

## По-русски

Требуется Chrome 111+. Релиз: распакуй ZIP. Из исходников: `npm ci` → `npm run build`.

`chrome://extensions` → Режим разработчика → Загрузить распакованное расширение → выбери папку релиза или **`.output/chrome-mv3`**. Для разработки: `npm run dev`, папка **`.output/chrome-mv3-dev`**. Корень репозитория загружать не нужно.

Открой приложение, нажми VueSift, выбери компонент и поле. Введи JSON и сохрани. Перезагрузка страницы для поиска не нужна. Доступ к другому домену iframe предоставляется отдельно.
