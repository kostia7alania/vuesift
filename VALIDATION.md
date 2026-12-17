# Validation status

## v0.4.0

| Area | Actual evidence |
| --- | --- |
| Runtime/build | Node 26.15.0, WXT 0.21.5, Vue 3.5.47, Vite 8.4.4, Nuxt UI 4.13.3, Tailwind 4.3.5 |
| Type checking | TypeScript 7.1.1-rc + `@vue/content-mapper` 4.0.0-alpha.13; native `tsc --noEmit --runExternalCode` passes |
| Template diagnostics | Deliberate missing SFC property rejected with TS2339; temporary change restored, clean check passed |
| Clean installation | Frozen pnpm installation passed in a disposable directory; locked runtime used Node 26.15.0 from a Node 24 host |
| Engine | 24/24 contracts pass: 15 probe, 6 frame overlay/picker and 3 localization tests, including edits/undo, stale document/value rejection, production discovery and manual attach contracts |
| Production artifact | `pnpm zip` and production manifest/package validation passed; ZIP approximately 235 kB |
| Nuxt UI browser fixture | Real Vue 2.7.16 and Vue 3.5.13 in two nested frames: 4 components found, Vue 2 prop edit/undo, Vue 3 setup 2 → 7, invalid JSON feedback, Escape dismissal and layout passed |
| Node auto-use | pnpm downloads and runs pinned Node 26.15.0 through `devEngines.runtime`; no custom shell hook |
| Architecture | Template/script/style order; page `model.ts`/`types.ts`, prefixed Tailwind utilities, typed self-contained probe; Biome and Steiger checks passed |
| Installed Chrome / HMR | Installed popup observed with 91 Vue components on the owner’s app and 4 components across nested Vue 2/3 test frames. New controls appeared in the running development popup. Restart recovery and the persistent panel were observed; the owner’s site was not reloaded |
| Cross-origin permissions / Devtools frontend | Not verified in an installed extension |

The latest production-bundle fixture passed one-click boolean save/undo, boolean-to-number editing through the adjacent pencil, inline Escape cancel, nested type-menu Escape, object-modal layering and Escape, invalid JSON feedback, exact component handoff, late-frame auto discovery (4 → 6 components) and on-page picking without triggering the underlying counter. The browser fixture used a mock Chrome transport and real Vue 2.7.16/Vue 3.5.13 runtimes. It does not establish real scripting permissions, installed-extension behavior or live Devtools frontend integration.

The compiler and mapper are prereleases explicitly selected by the owner. `stripTypeScriptTypes`, used only by Node contract tests, emits its standard experimental warning. The obsolete npm lockfile and custom reload server were removed after pnpm migration.

Production manifest validation excludes development background scripts, content scripts and localhost permission/CSP. Documentation, research and brand promotions are outside the production artifact. WXT's browser launcher is disabled; these configuration checks do not prove installed-Chrome session behavior.

## Release and limits

Published packages are listed in [GitHub Releases](https://github.com/kostia7alania/vuesift/releases). No Chrome Web Store submission or approval is established. Promotional boards contain labelled illustrative UI, not installed-extension captures.

Some production builds omit the runtime references needed for discovery. Closed Shadow DOM and components without instances have limits. Props may be overwritten by parents; edits can trigger application effects. Manual Devtools attach cannot reconstruct build-stripped instrumentation.

The compiled editor smoke check does not establish Escape behavior of the installed Chrome action popup. Chromium 159 has a regression test for cancellation with `preventDefault`; installed-popup keyboard verification was interrupted by manual browser use. The side panel was visibly open with an exact Vue 3 component after extension restart.

The final affordance fixture measured all visible enabled button/checkbox hit boxes at least 24 × 24 CSS px, with pointer cursors. Frame/component selection and disclosure retained separate action names. After compacting, the 790px inspector header measured about 57px tall in one row, the search block 72px, and the sidebar 240px wide. These sampled checks are not a full accessibility conformance audit.
