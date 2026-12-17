# Install VueTweak

[Download VueTweak for Chrome (.zip)](https://github.com/kostia7alania/vuetweak/releases/latest/download/VueTweak-Chrome.zip) · [Website](https://kostia7alania.ru/tools/vuetweak/) · [По-русски](https://kostia7alania.ru/tools/vuetweak/ru/)

1. Extract the ZIP to a folder you will keep. The packaged extension needs no Node.js.
2. In Chrome 116+, open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.

To build from source, run `pnpm install --frozen-lockfile` and `pnpm build`. Load `.output/chrome-mv3`. For watched development, run `pnpm dev` and load `.output/chrome-mv3-dev`.

## Inspect an embedded app

Open VueTweak on the app tab. Choose **Inspector** → **Pick frame**, click inside the iframe, then select a component. If a frame is missing, enable **Show all frames**, expand the frame and click **Allow** next to the host when Chrome needs access. **Auto scan** checks for late-loaded components. **Refresh** reads the selected state again.

Press `/` to search the tree by component or frame URL. Hover over a component to highlight it. Filter state by key, path or value. Copy values or paths and pin fields. Pins survive reopening the popup and reloading the same page when its frame and component tree path can be identified. They read fresh values without replaying edits. Browser restarts and extension reloads or updates clear them. To use the selected component in Chrome DevTools, click **Expose in Console**, select its frame and enter `window.$vs0`. Click **Release Console reference** when done.

Toggle a boolean to apply it immediately or click the pencil, enter JSON and choose **Save value**. Strings need double quotes. **Undo** restores the previous value while the current value still matches the edit. History belongs to the open popup or side panel and clears on a tab switch or page navigation.

Click **Put on page** beside a field to keep it in a floating panel outside the popup. Booleans and numeric `0/1` have one-click controls; the pencil edits JSON inline. The panel has Undo, remove and collapse controls. The inspector header lists all exported fields for removal, including ones whose component is unavailable. A matching page reload restores the panel while Chrome still grants access. Browser restart or extension reload/update clears its session configuration.

VueTweak finds Vue 2 and Vue 3 components in nested iframes without a rebuild when production apps retain the required runtime references. Closed shadow roots can limit discovery. Parent renders can overwrite props. Undo cannot reverse app requests triggered by your edit.

## По-русски

1. [Скачай ZIP](https://github.com/kostia7alania/vuetweak/releases/latest/download/VueTweak-Chrome.zip) и распакуй в папку, которую оставишь на компьютере.
2. В Chrome 116+ открой `chrome://extensions` и включи **Режим разработчика**.
3. Нажми **Загрузить распакованное расширение** и выбери папку с `manifest.json`. Для локальной сборки используй `.output/chrome-mv3`, для разработки с `pnpm dev` выбери `.output/chrome-mv3-dev`.

Открой VueTweak на вкладке приложения. Нажми **Инспектор** → **Выбрать фрейм**, кликни внутри iframe и выбери компонент. Если фрейма нет в списке, включи **Показать все фреймы**, раскрой нужную строку и при необходимости нажми **Разрешить** рядом с адресом сайта. **Автопоиск** находит компоненты, которые загрузились позже. Кнопка **Обновить** заново считывает состояние.

Наведи курсор на компонент, чтобы подсветить его на странице. Ищи поля по ключу, пути или значению, копируй путь или значение и закрепляй нужные поля. Пины сохраняются между открытиями попапа и после перезагрузки той же страницы, если удалось определить фрейм и путь компонента в дереве. Значения читаются заново, правки не повторяются. Перезапуск браузера, перезагрузка или обновление расширения очищают пины. Выбранный компонент можно вручную передать в Console. В контексте нужного фрейма он будет доступен через `window.$vs0`. После проверки освободи ссылку.

Нажми **На страницу** рядом с полем, чтобы вынести его в плавающую панель. Флажки и числа 0/1 переключаются одним нажатием, JSON редактируется прямо в панели. Панель работает после закрытия попапа и возвращается после перезагрузки той же страницы, если компонент удалось найти. Используй отмену, сворачивание и удаление в панели. Список в заголовке инспектора позволяет удалить и недоступные поля.

Флажок меняет значение сразу. Для других правок нажми на карандаш, введи JSON и нажми **Сохранить**. **Отменить изменение** вернёт предыдущее значение, пока приложение не успело его изменить. История правок остаётся в том окне или панели, где ты их сделал, и сбрасывается при смене вкладки или переходе на другую страницу. Отмена не отзывает уже отправленные запросы приложения.

## Download from a terminal

These commands only download and extract the universal package. Finish with **Load unpacked** in Chrome; the terminal cannot silently approve an unpacked extension for every browser profile.

macOS / Linux, from a folder you will keep:

```sh
curl -fL https://github.com/kostia7alania/vuetweak/releases/latest/download/VueTweak-Chrome.zip -o VueTweak-Chrome.zip
unzip VueTweak-Chrome.zip -d VueTweak
```

Windows PowerShell, from a folder you will keep:

```powershell
Invoke-WebRequest 'https://github.com/kostia7alania/vuetweak/releases/latest/download/VueTweak-Chrome.zip' -OutFile 'VueTweak-Chrome.zip'
Expand-Archive 'VueTweak-Chrome.zip' -DestinationPath 'VueTweak'
```

The package is validated for Chrome. Other Chromium browsers may have different extension and Side Panel support; Yandex Browser is not yet verified. Chrome Web Store installation and automatic updates require a separate store publication. [Chrome installation policy](https://developer.chrome.com/docs/extensions/how-to/distribute/install-extensions).
