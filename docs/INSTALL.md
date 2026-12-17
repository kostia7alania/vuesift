# Install VueSift

[Download the latest universal Chrome ZIP](https://github.com/kostia7alania/vuesift/releases/latest/download/VueSift-Chrome.zip)

No Node or source code is needed for the packaged build. Choose the extracted folder, not the ZIP itself. Keep that folder in place after installing; Chrome loads its files from there.

| Published release | Source checkout |
| --- | --- |
| Unzip the release ZIP | Run `pnpm install --frozen-lockfile`, then `pnpm build` |
| Select its folder containing `manifest.json` | Select `.output/chrome-mv3` |

Use Chrome 116 or newer. Open `chrome://extensions` → **Developer mode** → **Load unpacked**. Then open your application and click VueSift. Do not select the source repository root. For watched development, use `pnpm dev` and load `.output/chrome-mv3-dev` instead.

The WXT/Nuxt UI build passes local checks; installed-Chrome permissions and HMR are checked separately.

Select a frame/component → open a props/data/setup field → enter JSON → save manually. Strings need double quotes. Undo works while the current value still matches; its history ends when the popup closes. Other-origin frames can require an **Allow host** click. Scanning itself does not require refreshing the application page.

In the state panel, filter by key, path or value, copy values or paths, and pin fields for the current session. Hover a component to highlight its DOM. To inspect the selected component in DevTools, expose it explicitly, choose its frame in the Console and enter `window.$vs0`. Use the release action when finished.

Vue discovery depends on runtime references. Some production builds and closed Shadow DOM are unavailable. Parent renders may overwrite props; edits can trigger application effects. VueSift does not change source code or server permissions.

## По-русски

Требуется Chrome 116+. Релиз: распакуй ZIP. Из исходников: `pnpm install --frozen-lockfile` → `pnpm build`.

`chrome://extensions` → Режим разработчика → Загрузить распакованное расширение → выбери папку релиза или **`.output/chrome-mv3`**. Для разработки: `pnpm dev`, папка **`.output/chrome-mv3-dev`**. Корень репозитория загружать не нужно.

Открой приложение, нажми VueSift, выбери компонент и поле. Введи JSON и сохрани. Перезагрузка страницы для поиска не нужна. Доступ к другому домену iframe предоставляется отдельно.

## Download from a terminal

These commands only download and extract the universal package. Finish with **Load unpacked** in Chrome; the terminal cannot silently approve an unpacked extension for every browser profile.

macOS / Linux, from a folder you will keep:

```sh
curl -fL https://github.com/kostia7alania/vuesift/releases/latest/download/VueSift-Chrome.zip -o VueSift-Chrome.zip
unzip VueSift-Chrome.zip -d VueSift
```

Windows PowerShell, from a folder you will keep:

```powershell
Invoke-WebRequest 'https://github.com/kostia7alania/vuesift/releases/latest/download/VueSift-Chrome.zip' -OutFile 'VueSift-Chrome.zip'
Expand-Archive 'VueSift-Chrome.zip' -DestinationPath 'VueSift'
```

The package is validated for Chrome. Other Chromium browsers may have different extension and Side Panel support; Yandex Browser is not yet verified. Chrome Web Store installation and automatic updates require a separate store publication. [Chrome installation policy](https://developer.chrome.com/docs/extensions/how-to/distribute/install-extensions).
