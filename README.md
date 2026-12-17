# VueSift

**[DOWNLOAD · VueSift for Chrome (.zip)](https://github.com/kostia7alania/vuesift/releases/latest/download/VueSift-Chrome.zip)**

Unzip the package, open `chrome://extensions`, enable **Developer mode**, then choose **Load unpacked** and select the folder containing `manifest.json`. Chrome 116+ on macOS, Windows and Linux.

[![Check and package](https://github.com/kostia7alania/vuesift/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/kostia7alania/vuesift/actions/workflows/check.yml)
[![Latest release](https://img.shields.io/github/v/release/kostia7alania/vuesift)](https://github.com/kostia7alania/vuesift/releases/latest)

## Inspect the Vue app already running in Chrome

VueSift walks Vue’s live component tree directly, even when the Vue DevTools panel is unavailable. Find Vue 2 and Vue 3 components across iframes and in production builds that retain runtime references. No rebuild or page reload.

**On a legacy portal, InstaVue showed `No Vue apps detected` for the target iframe. VueSift found the running components and let the developer edit their state.**

| Workflow | VueSift |
| --- | --- |
| **Find the component** | Inspect mixed Vue 2 and Vue 3 apps from one popup. |
| **Pick the iframe** | Hover a frame to highlight it or click it on the page from the side panel. |
| **Edit and undo** | Inspect props, data, setup and computed. Edit supported values and undo locally. |

![VueSift visual identity](branding/brand-board.png)

The browser fixture found four components across nested iframes running production Vue 2 and Vue 3. Edits and undo updated the rendered page with Chrome transport mocked. In installed Chrome, VueSift found 91 components in one legacy application. [Validation details](VALIDATION.md).

## Use

Click VueSift on your app tab and search by component name or frame URL. Open the side panel to keep the same frame and component selected while you use the page. **Show all** reveals empty frames. **Keep searching for Vue** rescans accessible frames every two seconds while idle, including late-loaded apps. For an iframe on another origin, use **Allow host**.

Filter state by key, path or value. Copy a field value or path, or pin fields for the current session. Hover a component to highlight its DOM on the page. The selected component can also be highlighted from the state panel. To inspect it manually, use the Console action, select the matching frame in Chrome DevTools, and enter `window.$vs0`. Release the reference with the release action when finished.

Toggle booleans or edit supported values as JSON. VueSift shows the actual result and can undo the last edit while that value is still current. Production discovery depends on retained runtime references. Closed Shadow DOM and components without live instances limit scanning. Parent renders can overwrite props, and reactive edits may trigger app effects. VueSift runs locally, with no backend or telemetry.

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

After `pnpm dev`, load `.output/chrome-mv3-dev` once through **Load unpacked** and keep WXT running while editing. Its browser launcher is disabled to preserve the existing Chrome profile. VueSift calls `executeScript` on demand. Production output is `.output/chrome-mv3`, and ZIPs are generated in `.output`. [Development guide](docs/DEVELOPMENT.md).

| Contribute | Launch |
| --- | --- |
| [Installation](docs/INSTALL.md) | [Store copy, EN/RU](docs/chrome-web-store/LISTING.md) |
| [AI agent guide](AGENTS.md) | [Competitor research](docs/research/competitors.md) |
| [Quick wins backlog](docs/BACKLOG.md) | [Publishing](docs/chrome-web-store/PUBLISHING.md) |
| [Architecture](docs/architecture.md) | [Search evidence](docs/research/search-intent.md) |
| [Actual checks and limits](VALIDATION.md) | [Publishing](docs/chrome-web-store/PUBLISHING.md) |
| [Devtools attach limits](docs/DEVTOOLS-ATTACH.md) | [Privacy draft](docs/chrome-web-store/PRIVACY.md) |

Find all packaged builds on [GitHub Releases](https://github.com/kostia7alania/vuesift/releases). The image above is a brand illustration with sample data.
