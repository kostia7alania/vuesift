# VueSift

**Vue Inspector & State Editor.** Find the component. Inspect the state.

![VueSift visual identity](branding/brand-board.png)

Chrome extension for Vue 2 and Vue 3: inspect components across permitted frames, edit JSON values and undo local changes. Independent tool, unaffiliated with the official Vue DevTools project.

## Install

1. Download and unzip the release ZIP, or clone this repository.
2. Open `chrome://extensions` → **Developer mode** → **Load unpacked**.
3. Select the folder containing `manifest.json`, then click VueSift on your application tab.

No page reload is required for scanning. UI and metadata are available in English and Russian.

## Inspect → edit → undo

| Inspect | Edit | Restore |
| --- | --- | --- |
| Choose a frame and component | Open a props/data/setup field | Undo the last edit |
| Filter by name or frame URL | Enter JSON, then save manually | Current state must still match |
| View computed values | Read the actual result | History lasts until popup closes |

Nested frames and open Shadow DOM are discovered without relying on iframe names. A frame on another origin may need its own **Allow host** click. VueSift starts with temporary `activeTab` access; it does not request persistent access to every site by default.

Props can be overwritten by the parent. Changes affect the running instance and can trigger the application's own watchers/effects. They do not modify source code or server permissions. Vue builds that omit runtime references, functional components without instances and closed Shadow DOM have discovery limits. Non-JSON values stay read-only.

## Develop

```text
source edit → local watcher → extension reload
                             page stays open
```

`npm run dev` builds `dist/dev` and watches the source. Load **dist/dev** once in Chrome. Later runtime edits reload the dev extension automatically; open popup state is reset. Production ZIPs contain no reload client or localhost permission. [Development guide](docs/DEVELOPMENT.md).


```sh
npm run check
npm test
npm run package
```

No runtime dependencies or build step. Packaging uses Python's standard library and creates `dist/vuesift-<version>.zip`. The package has a short standalone installation README; research and promotional artwork stay in the repository.

| For contributors | For launch |
| --- | --- |
| [AI agent instructions](AGENTS.md) | [Store copy, EN/RU](store/LISTING.md) |
| [Runtime architecture and contracts](docs/architecture.md) | [Search evidence](docs/research/search-intent.md) |
| [Actual validation and limits](VALIDATION.md) | [Publishing steps](store/PUBLISHING.md) |
| [Visual asset sources](branding/ASSETS.md) | [Privacy draft](store/PRIVACY.md) |

The board and promotional tiles contain clearly labelled illustrative UI with synthetic data. They are not screenshots of an installed extension. No telemetry, backend or third-party uploads are implemented.
