# Validation status

## v0.4.0

| Area | Actual evidence |
| --- | --- |
| Runtime/build | Node 26.15.0, WXT 0.21.5, Vue 3.5.47, Vite 8.4.4, Nuxt UI 4.13.3, Tailwind 4.3.5 |
| Type checking | TypeScript 7.1.1-rc + `@vue/content-mapper` 4.0.0-alpha.13; native `tsc --noEmit --runExternalCode` passes |
| Template diagnostics | Deliberate missing SFC property rejected with TS2339; temporary change restored, clean check passed |
| Clean installation | `npm ci` passed on Node 26.15.0; npm reported zero vulnerabilities |
| Engine | 15/15 probe contracts pass, including edits/undo, stale document/value rejection, production discovery and manual attach contracts |
| Production artifact | `npm run zip` and `node scripts/check.mjs --build` pass; ZIP approximately 200 kB |
| Nuxt UI browser fixture | Real Vue 2.7.16 and Vue 3.5.13 in two nested frames: 4 components found, Vue 2 prop edit/undo, Vue 3 setup 2 → 7, invalid JSON feedback, Escape dismissal and layout passed |
| Node auto-use | Existing zsh/NVM switched from 26.7.0 to pinned 26.15.0 when entering the repository |
| Architecture | Template/script/style order; page `model.ts`/`types.ts`, scoped UI styles, typed self-contained probe |
| Installed Chrome / HMR | Pending manual unpacked installation |
| Cross-origin permissions / Devtools frontend | Not verified in an installed extension |

The browser fixture used the production bundle and serialized compiled probe with a mock Chrome transport. It does not establish real scripting permissions, installed-extension behavior or live Devtools frontend integration.

The compiler and mapper are prereleases explicitly selected by the owner. `stripTypeScriptTypes`, used only by Node contract tests, emits its standard experimental warning. npm retried corrupted cached tarballs during installation and completed successfully.

Production manifest validation excludes development background scripts, content scripts and localhost permission/CSP. Documentation, research and brand promotions are outside the production artifact. WXT's browser launcher is disabled; these configuration checks do not prove installed-Chrome session behavior.

## Release and limits

Published packages are listed in [GitHub Releases](https://github.com/kostia7alania/vuesift/releases). No Chrome Web Store submission or approval is established. Promotional boards contain labelled illustrative UI, not installed-extension captures.

Some production builds omit the runtime references needed for discovery. Closed Shadow DOM and components without instances have limits. Props may be overwritten by parents; edits can trigger application effects. Manual Devtools attach cannot reconstruct build-stripped instrumentation.
