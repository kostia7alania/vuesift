# Development

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Install pnpm 12.29.0. It downloads and uses Node 26.15.0 for this project. In the existing Chrome profile, open `chrome://extensions` → Developer mode → Load unpacked → select **`.output/chrome-mv3-dev`** once. Keep the WXT terminal running.

```mermaid
flowchart LR
  V[Vue / TS / CSS edit] --> W[WXT + Vite dev server]
  W --> U[Popup / widget iframe HMR]
  W --> B[Extension update for bootstrap / manifest changes]
  P[Inspected application page] --- K[Keep session; do not reload manually]
```

`webExt.disabled: true` prevents WXT from launching a separate browser/profile. This project registers no content-script entrypoint: the probe runs via `executeScript`, avoiding the content-script update path that can reload tabs. Installed Chrome showed updated popup controls and side-panel recovery; exact observations and remaining checks are in [VALIDATION.md](../VALIDATION.md). Do not promise state-preserving HMR for every change; extension reload can close the popup and reset its unsaved inputs/undo history. Application reactive edits can still trigger their own effects.

The development page widget renders inside `page-widget-frame.html`, an extension iframe with WXT/Vite HMR. Editing its Vue components or CSS updates the mounted renderer without reloading the inspected page. After first installing this version, reload only the extension once to pick up the development manifest, then export a field again. Changes to the worker, bootstrap or manifest can still restart the extension; a full renderer remount may discard its draft and undo history. Keep the dev server running. [WXT iframe UI](https://wxt.dev/guide/essentials/content-scripts#iframe).

The iframe is a development-only web-accessible resource. The renderer sends typed requests over a private `MessagePort` to the isolated host, which forwards them to the worker. Field values travel over this private channel. Production keeps the closed ShadowRoot widget and excludes the iframe, broker and development resource declaration. Both use VueUse for pointer gestures and share the same keyboard actions and viewport limits.

## Stack and commands

| Item | Current source configuration |
| --- | --- |
| Package manager | pnpm 12.29.0, Node 26.15.0 runtime |
| Extension/build | WXT 0.21.5, Vite 8.4.4 |
| Popup | Vue 3.5.47, Nuxt UI 4.13.3, Tailwind CSS 4.3.5 |
| Type checking | TypeScript 7.1.1-rc + `@vue/content-mapper` 4.0.0-alpha.13 |
| Lint and format | Biome 2.6.11 with experimental Vue SFC support |
| Architecture checks | Steiger 0.10.0 with the FSD plugin 0.8.2 |
| Icons | Local Lucide collection; no remote icon requests |
| Structure | `app` → `pages/inspector` → `shared` |

| Command | Purpose |
| --- | --- |
| `pnpm install --frozen-lockfile` | Install locked dependencies and prepare WXT types |
| `pnpm dev` | Watch/build development extension |
| `pnpm typecheck` | `tsc --noEmit --runExternalCode` for TS and Vue SFCs |
| `pnpm lint` | Lint code and Vue templates |
| `pnpm format` | Apply formatting to files listed in `biome.json` |
| `pnpm format:check` | Check formatting without writing files |
| `pnpm check:fsd` | Verify layer imports and slice public APIs |
| `pnpm check` | Lint and format check in one Biome run, then architecture, native type and metadata checks |
| `pnpm test` | Node probe contract tests |
| `pnpm build` | Production `.output/chrome-mv3` |
| `pnpm zip` | Production archive under `.output` |

`tsconfig.json` extends generated `.wxt/tsconfig.json` and registers `@vue/content-mapper` for `.vue` files. Regenerate WXT types through preparation rather than editing generated files. SFC order is template, script setup, then any local style. Page types use `type` aliases in `src/pages/inspector/types.ts`.

Before handoff, load the dev output and check popup updates, manifest updates, preserved application session and other-origin permissions on disposable fixtures. Then test the production build separately. Status belongs in [VALIDATION.md](../VALIDATION.md), not an unverified success claim.

## Native TypeScript and Vue SFCs

```sh
pnpm typecheck
# tsc --noEmit --runExternalCode
```

The project uses TypeScript **7.1.1-rc** directly with **`@vue/content-mapper` 4.0.0-alpha.13**. The mapper is registered for `.vue` in `tsconfig.json`, with Vue target 3.5. `--runExternalCode` allows the compiler to run this installed mapper locally; it does not add external script execution to the extension.

The RC compiler and alpha mapper are explicit owner choices, not stable-toolchain claims. Do not silently substitute another checker or upgrade versions. Validate SFC template diagnostics on this exact setup before claiming native template-check coverage. The deliberate invalid-template check and restored clean run are recorded in VALIDATION.md.

Steiger's import resolver declares its own TypeScript 5 dependency. pnpm reports an optional TypeScript 5 peer mismatch for `tsconfck`. Steiger uses its configuration parser, which runs without the compiler. The project's `tsc` command uses TypeScript 7.

Nuxt UI is configured for the extension rather than Nuxt routing: router, automatic color mode and automatic imports/components are disabled. Components are imported explicitly; UI configuration lives in `wxt.config.ts`, theme in `src/app/style.css` and scoped layout styles in each component. Tailwind CSS 4 raises the configured minimum to Chrome 111. Lucide icons are bundled from the installed local collection.

The native check, Nuxt UI build and browser fixture smoke test passed locally. Restart the WXT dev server after toolchain/config changes, then reload only the extension if Chrome requires it; do not refresh a session-sensitive inspected page to test development setup.

## Pinned Node runtime

The `packageManager` field pins pnpm **12.29.0**. [Install pnpm](https://pnpm.io/installation) so the native executable is on your PATH. Both local development and CI install from `pnpm-lock.yaml`.

`devEngines.runtime` pins Node **26.15.0** and downloads it during installation. Run commands through pnpm to use that runtime. For example, `pnpm exec node --version` should print `v26.15.0`. NVM and IDEs can use the same version from `.nvmrc`. [pnpm runtime configuration](https://pnpm.io/package_json#devenginesruntime).

The locked Nuxt UI and Vue mapper releases were newer than pnpm’s default 24-hour minimum age during setup. `pnpm-workspace.yaml` records exact-version exceptions after registry tarball SHA-512 values were verified against the lockfile; the default age policy remains for other packages.
