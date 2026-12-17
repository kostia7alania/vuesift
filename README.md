# VueTweak

[![VueTweak · Inspect. Tweak. See it live. Vue 2 & 3 in DEV and PROD. Even in nested iframes.](branding/cover.png)](https://kostia7alania.ru/tools/vuetweak/)

Pick an iframe, find a Vue 2 or Vue 3 component and edit its state in Chrome. See the result on the page and undo the change without a reload.

**[Download VueTweak for Chrome (.zip)](https://github.com/kostia7alania/vuetweak/releases/latest/download/VueTweak-Chrome.zip)** · [Installation](docs/INSTALL.md) · [Website](https://kostia7alania.ru/tools/vuetweak/) · [По-русски](https://kostia7alania.ru/tools/vuetweak/ru/)

[![Check and package](https://github.com/kostia7alania/vuetweak/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/kostia7alania/vuetweak/actions/workflows/check.yml)
[![Latest release](https://img.shields.io/github/v/release/kostia7alania/vuetweak)](https://github.com/kostia7alania/vuetweak/releases/latest)

I built VueTweak when my usual tools couldn’t see a production Vue app inside an iframe on a legacy portal. VueTweak looks for live components in each permitted frame, even when the Vue DevTools panel is unavailable.

## Inspect your first iframe

Unzip the download. In Chrome 116+, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.

1. **Find the frame.** Open VueTweak on your app tab. Press `/` to search by component name or frame URL. For a missing iframe, enable **Show all frames**, expand its row and click **Allow** next to the host if needed.
2. **Pick it on the page.** Click **Inspector** to open the side panel, then **Pick frame** and click inside the iframe. Select a component to inspect props, data, Vue 3 setup state and read-only computed values.
3. **Try a change.** Toggle a boolean or use the pencil to edit a supported value as JSON. Check what the app accepted. The changed row is highlighted. **Undo** shows its path and restores the previous value if it still matches your edit. Stay in the same popup or panel to keep the undo history.

Hover over a component to highlight it on the page. Filter state by key, path or value. Copy a value or its path, or pin a field to keep it in view. Pins survive reopening the popup and reloading the same page when its frame and component tree path can be identified. They keep field paths, not values or edits. Browser restart and extension reload or update clear them. For a closer look, use **Expose in Console** and inspect `window.$vs0` in the matching frame. Choose **Release Console reference** when finished.

**Refresh** rereads the selected component. Optional **Auto scan**, under **Additional actions** (⋯), looks for new components every two seconds while idle and starts off. Use the globe menu to choose **Auto (browser)**, **Русский** or **English**; the preference is saved locally.

**Put on page** adds a field to a compact floating panel that stays usable after the popup closes. Toggle booleans or numeric `0 ↔ 1`, edit JSON inline and undo the last accepted change. The panel reads fresh values and returns after a matching page reload. Drag the floating panel by its title and resize it using the lower-left grip. Arrow keys on either handle work too. Its header button in the inspector lists all configured controls, including unavailable ones, for removal.

Inspection and editing run locally without a backend or telemetry. Parent renders can overwrite props. Edits may trigger app requests that Undo cannot reverse. Production builds must retain references to Vue component instances. Closed shadow roots can limit discovery.

In a [browser test](VALIDATION.md) with production Vue 2 and Vue 3 in nested iframes, the extension found four components. Editing a Vue 3 counter changed the page from 2 to 7. Undo restored 2. The test simulated Chrome extension APIs.

## Develop

```mermaid
flowchart LR
  E[Edit Vue / TypeScript] --> W[WXT + Vite]
  W --> P[Popup update / extension reload]
  A[Existing application tab] --- S[Keep its session]
```

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm test
pnpm build
pnpm zip
```

Stack includes WXT 0.21.5, Vue 3.5.47, Vite 8.4.4, Nuxt UI 4.13.3, Tailwind CSS 4.3.5 and locally bundled Lucide icons. TypeScript 7.1.1-rc and `@vue/content-mapper` 4.0.0-alpha.13 check Vue SFCs directly. Both checker packages are prereleases.

Source follows FSD Lite (`app` → `pages/inspector` → `shared`). Page types live in `pages/inspector/types.ts`. SFCs put template before script. The inspected-page probe is self-contained TypeScript.

After `pnpm dev`, load `.output/chrome-mv3-dev` once through **Load unpacked** and keep WXT running while editing. Its browser launcher is disabled to preserve the existing Chrome profile. VueTweak calls `executeScript` on demand. Production output is `.output/chrome-mv3`, and ZIPs are generated in `.output`. [Development guide](docs/DEVELOPMENT.md).

| Contribute | Launch |
| --- | --- |
| [Installation](docs/INSTALL.md) | [Store copy, EN/RU](docs/chrome-web-store/LISTING.md) |
| [AI agent guide](AGENTS.md) | [Competitor research](docs/research/competitors.md) |
| [State and runtime tools](docs/BACKLOG.md) | [GitHub Pages](https://kostia7alania.github.io/vuetweak/) |
| [Architecture](docs/architecture.md) | [Search evidence](docs/research/search-intent.md) |
| [Actual checks and limits](VALIDATION.md) | [Publishing](docs/chrome-web-store/PUBLISHING.md) |
| [Devtools attach limits](docs/DEVTOOLS-ATTACH.md) | [Privacy draft](docs/chrome-web-store/PRIVACY.md) |

[All GitHub releases](https://github.com/kostia7alania/vuetweak/releases)
