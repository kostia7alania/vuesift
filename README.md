# VueSift

**Vue Inspector & State Editor.** Find the component. Inspect the state.

![VueSift visual identity](branding/brand-board.png)

Chrome 111+ MV3 extension for Vue 2/3: find components across permitted frames, inspect state, manually edit JSON and undo local changes. Independent of the official Vue DevTools project.

## Use

| Install a release | Develop from source |
| --- | --- |
| Unzip the published release | `npm ci` → `npm run dev` |
| Load the folder containing `manifest.json` | Load `.output/chrome-mv3-dev` once |
| Click VueSift on your application tab | Keep WXT running while editing |

Load through `chrome://extensions` → **Developer mode** → **Load unpacked**. The repository root is source, not an unpacked extension. See [installation](docs/INSTALL.md).

| Inspect | Edit | Restore |
| --- | --- | --- |
| Choose a frame and component | Open a props/data/setup field | Undo the last edit |
| Filter by name or frame URL | Enter JSON and save manually | Current state must still match |
| View computed values | Read the actual result | History lasts until popup closes |

Iframe names are not required. Other-origin frames may need **Allow host**. Discovery depends on runtime references; some production builds, functional components and closed Shadow DOM cannot be inspected. Props may be overwritten by their parent. Reactive edits can trigger the application's effects; they do not change source code or server permissions.

## Develop

```mermaid
flowchart LR
  E[Edit Vue / TypeScript] --> W[WXT + Vite]
  W --> P[Popup update / extension reload]
  A[Existing application tab] --- S[Keep its session]
```

```sh
npm ci
npm run dev
npm run check
npm test
npm run build
npm run zip
```

Stack: WXT 0.21.5, Vue 3.5.47, Vite 8.4.4, Nuxt UI 4.13.3 and Tailwind CSS 4.3.5, with locally bundled Lucide icons. Vue SFCs are checked directly by TypeScript 7.1.1-rc and `@vue/content-mapper` 4.0.0-alpha.13. These checker packages are prereleases, selected explicitly for native SFC checking; the native checker and production build are validated locally.

Source uses FSD Lite: `app` → `pages/inspector` → `shared`. Page types live in `pages/inspector/types.ts`; SFCs put template before script. The inspected-page probe remains self-contained TypeScript.

WXT's browser launcher is disabled to preserve the existing Chrome profile. No content-script entrypoint is registered; inspection uses `executeScript`. Actual installed-Chrome HMR/session behavior still needs verification. Production output is `.output/chrome-mv3`; ZIPs are generated in `.output`. [Development guide](docs/DEVELOPMENT.md).

| Contribute | Launch |
| --- | --- |
| [AI agent guide](AGENTS.md) | [Store copy, EN/RU](docs/chrome-web-store/LISTING.md) |
| [Architecture](docs/architecture.md) | [Search evidence](docs/research/search-intent.md) |
| [Actual checks and limits](VALIDATION.md) | [Publishing](docs/chrome-web-store/PUBLISHING.md) |
| [Devtools attach limits](docs/DEVTOOLS-ATTACH.md) | [Privacy draft](docs/chrome-web-store/PRIVACY.md) |

Download packaged builds from [GitHub Releases](https://github.com/kostia7alania/vuesift/releases). Promotional UI uses synthetic data and is not an installed-extension screenshot. No telemetry or backend is implemented.
