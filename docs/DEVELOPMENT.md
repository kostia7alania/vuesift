# Development

```sh
npm ci
npm run dev
```

Use Node 26.15.0. In the existing Chrome profile, open `chrome://extensions` → Developer mode → Load unpacked → select **`.output/chrome-mv3-dev`** once. Keep the WXT terminal running.

```mermaid
flowchart LR
  V[Vue / TS / CSS edit] --> W[WXT + Vite dev server]
  W --> U[Popup HMR or extension update]
  P[Inspected application page] --- K[Keep session; do not reload manually]
```

`webExt.disabled: true` prevents WXT from launching a separate browser/profile. This project registers no content-script entrypoint: the probe runs via `executeScript`, avoiding the content-script update path that can reload tabs. Installed-Chrome behavior has not yet been verified for this migration. Do not promise state-preserving HMR for every change; extension reload can close the popup and reset its unsaved inputs/undo history. Application reactive edits can still trigger their own effects.

## Stack and commands

| Item | Current source configuration |
| --- | --- |
| Extension/build | WXT 0.21.5, Vite 8.4.4 |
| Popup | Vue 3.5.47, Nuxt UI 4.13.3, Tailwind CSS 4.3.5 |
| Type checking | TypeScript 7.1.1-rc + `@vue/content-mapper` 4.0.0-alpha.13 |
| Icons | Local Lucide collection; no remote icon requests |
| Structure | `app` → `pages/inspector` → `shared` |

| Command | Purpose |
| --- | --- |
| `npm ci` | Install locked dependencies; prepare WXT types |
| `npm run dev` | Watch/build development extension |
| `npm run typecheck` | `tsc --noEmit --runExternalCode` for TS and Vue SFCs |
| `npm run check` | Native type check and repository checks |
| `npm test` | Node probe contract tests |
| `npm run build` | Production `.output/chrome-mv3` |
| `npm run zip` | Production archive under `.output` |

`tsconfig.json` extends generated `.wxt/tsconfig.json` and registers `@vue/content-mapper` for `.vue` files. Regenerate WXT types through preparation rather than editing generated files. SFC order is template, script setup, then any local style. Page types use `type` aliases in `src/pages/inspector/types.ts`.

Before handoff, load the dev output and check popup updates, manifest updates, preserved application session and other-origin permissions on disposable fixtures. Then test the production build separately. Status belongs in [VALIDATION.md](../VALIDATION.md), not an unverified success claim.

## Native TypeScript and Vue SFCs

```sh
npm run typecheck
# tsc --noEmit --runExternalCode
```

The project uses TypeScript **7.1.1-rc** directly with **`@vue/content-mapper` 4.0.0-alpha.13**. The mapper is registered for `.vue` in `tsconfig.json`, with Vue target 3.5. `--runExternalCode` allows the compiler to run this installed mapper locally; it does not add external script execution to the extension.

The RC compiler and alpha mapper are explicit owner choices, not stable-toolchain claims. Do not silently substitute another checker or upgrade versions. Validate SFC template diagnostics on this exact setup before claiming native template-check coverage. The deliberate invalid-template check and restored clean run are recorded in VALIDATION.md.

Nuxt UI is configured for the extension rather than Nuxt routing: router, automatic color mode and automatic imports/components are disabled. Components are imported explicitly; UI configuration lives in `wxt.config.ts`, theme in `src/app/style.css` and scoped layout styles in each component. Tailwind CSS 4 raises the configured minimum to Chrome 111. Lucide icons are bundled from the installed local collection.

The native check, Nuxt UI build and browser fixture smoke test passed locally. Restart the WXT dev server after toolchain/config changes, then reload only the extension if Chrome requires it; do not refresh a session-sensitive inspected page to test development setup.

## Pinned Node runtime

`.nvmrc` pins Node **26.15.0**, the latest stable/LTS release checked on 17 December 2026. CI reads this file. `engines` and npm `devEngines` require the same version for install/run commands; they never silently download a different runtime.

On the owner's Mac, the existing NVM is configured with the documented zsh auto-use recipe: entering a project with `.nvmrc` installs the specified version if missing and selects it before `npm ci` or `npm run dev`. New terminals pick it up automatically; existing ones need `source ~/.zshrc` once. Noninteractive shells should source NVM and run `nvm use` or `nvm exec`; IDE runners must inherit the selected runtime. No Node bootstrap wrapper is shipped.

On another machine with NVM: `nvm install` → `npm ci` → `npm run dev`. Sources: [Node releases](https://nodejs.org/en/download), [NVM shell recipe](https://github.com/nvm-sh/nvm#zsh).
