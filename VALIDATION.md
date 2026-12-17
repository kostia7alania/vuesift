# Validation status

## Unreleased: widget HMR and numeric quick edits

`pnpm check`, all 90 tests, `pnpm build`, `pnpm zip` and production package-boundary validation passed. The production package excludes the dev renderer HTML, broker and web-accessible resource declaration. VueUse 14.4.0, already used by the locked Nuxt UI, is now an exact direct dependency for gestures; no second VueUse major was introduced.

A disposable Chromium profile with the unpacked dev extension and native window dimensions exercised real Chrome transport against production Vue 2.7.16 and nested Vue 3.5.47. The initial numeric widget click worked without moving the panel. The inspector's shared numeric button changed 0 → 1, Undo restored 0, and the adjacent raw JSON editor accepted a string and undid it back to a number. The widget's numeric write and Undo also changed the actual Vue DOM.

Removing and re-exporting the last field three times restored the same widget each time. The inspected document's `performance.timeOrigin` stayed unchanged and its counter stayed at 4. A 180 × 120 px pointer drag completed in full; dragging the width grip changed 288 → 384 px, and collapse/reopen kept that width. Pointer handling uses VueUse in the top document for the dev iframe, with keyboard buttons inside the renderer. The production ShadowRoot uses the same composable directly.

Changing a Vue template's grip stroke and restoring it updated the already mounted iframe through Vite HMR. The unsaved draft `7`, application count 4 and original document identity survived both updates, without applying the draft to the app. The temporary template change was restored before checks. Full script remounts, worker or manifest updates can still reset ephemeral widget state and require re-exporting controls.

The owner's Chrome configuration points at the expected dev output and its WXT server is listening. Direct attachment to that browser was unavailable; widget visibility in the owner's actual tab remains pending their check. No owner tab was reloaded. A first-click failure in the initial automated setup disappeared when the test used native window dimensions rather than an emulated viewport larger than the window; no speculative CSS workaround was added for it.

## v0.8.0

`pnpm check`, all 85 tests, production ZIP and manifest/package-boundary checks passed. The gesture regression fails on the previous implementation and passes after releasing a removed handle’s capture.

The installed development popup reproduced the missing Auto scan track; explicit switch slots restored a visible switch that accepted an on/off click. Auto scan is now optional under Additional actions, off by default. A fresh WXT development server is running without application-tab reloads.

The compiled browser fixture verified a 16 × 16 px checkbox indicator inside a transparent 24 × 24 px hit area, a 26 px inline input, and a roughly 30 px single-line editing row at the standard popup width. The switch retains the kit’s 200 ms transition. An English override saved to the fixture’s Chrome-local-storage substitute and remained selected after popup recreation; the current summary and original scan timestamp retranslated without remounting the editor. These fixture checks do not establish native Chrome storage behavior.

With the popup closed, dragging the widget moved its header to another part of the page. Dragging the lower-left grip widened it from 288 to 384 px; collapse/reopen restored the 384 px width. Narrowing the viewport clamped the panel inside it (12 px inset, 376 px width in a measured 400 px CSS viewport). Keyboard geometry and cancellation contracts have focused tests. Layout is in-memory for the current widget, not saved across page reloads.


## v0.7.0

`pnpm check` and 75 tests passed, along with the production build and ZIP checks. The compiled fixture also passed.

Native Chrome with the unpacked development extension was tested on a disposable page with Vue 2.7.16 and nested Vue 3.5.47. Exported numericFlag, enabled, count and a read-only computed field. After closing the popup, numeric 1 → 0 and Undo → 1 worked, boolean true → false updated the computed value to 0, and JSON count 3 → 12 produced the app’s doubled value 24. Escape cancelled a draft without changing count 3 or removing the widget. A real page reload restored all four controls with fresh default values and no replayed writes. The computed field had no edit control. The floating panel occupied 288 px at the bottom right.

The test reloaded only the extension and disposable fixture page. No production tab was reloaded.

## v0.6.0

Both localized production popups fit at 790 × 585. On a page with nested Vue 2 and Vue 3 production fixtures, the pinned Vue 3 count stayed at 2 during editing, changed to 7 on save, and returned to 2 on Undo. The Vue 2 example showed the saved data.count and expanded settings together.

Checked the side panel in English and Russian at 280, 320, 390, 480, 740 and 790 px wide. The slash shortcut, keyboard navigation, pin, edit, cancel, save, undo and automatic frame discovery worked. The panel keeps the filter and undo action in view while scrolling. These tests used a disposable browser with simulated Chrome APIs. Installed extension and site permission flows remain separate checks.

Local validation passed with pnpm check, all 60 tests, the production build, ZIP and package checks.

## v0.5.4

The reload bookmark change passes `pnpm check` and 60 tests. New contracts cover replacement document/frame/component IDs, fresh values, name/position paths, manual and automatic rediscovery, distinct parent queries/frame hashes/component paths, ambiguous sibling frames, corrupted metadata, SPA route changes during hashing and reload during an in-flight detail read. Mutation and undo guards are unchanged.

Production-bundle browser fixtures verified same-URL iframe reload followed by Refresh, full host-page reload with recreated documents, and a nested Vue 3 bookmark after its parent reload. A Vue 2 counter incremented from 3 to 4 before reload; the pin returned with the new app's default 3, without replaying the increment. A different iframe query did not inherit the pin. In an open inspector, pushState and hash changes hid the previous route's pin; pinning on the new route survived popup remount and reload. An 800 ms fixture transport allowed iframe reload during a detail read; the next Refresh restored the pin.

Chrome transport, navigation events and session storage were simulated, with synthetic session data preserved across fixture page reloads. These checks do not establish installed-Chrome lifecycle behavior. Bookmark matching uses full URL ancestry digests and component tree positions; changing those identities can require pinning again. Indistinguishable frames, opaque ancestry and incomplete trees retain document-only pins. Browser restart and extension reload/update still clear pins.

## v0.5.3

The English and Russian production popups showed all four components across two nested Vue frames. The pinned Vue 3 counter stayed at 2 while 7 was in the editor. After saving, the page showed 7. Undo restored 2. Both headers fit at 790 × 585. These checks used the compiled popup with a simulated Chrome transport.

Local checks passed for both locale descriptions, 52 tests, production build and ZIP. Only the current package name is published by the release workflow.

## v0.5.2

The pin persistence change passes `pnpm check` and 52 tests. Focused contracts cover popup teardown/recreation, independent component pin sets, exact document/token matching, delayed storage hydration, newer user selections, concurrent views, removing the last pin, explicit side-panel target priority, unrelated or cleared stored handoffs, and storage failures.

The production-bundle browser fixture remounted only the popup while retaining the target Vue app. The selected DemoCard and its pinned `data.count` returned automatically. Incrementing the target count from 3 to 4, then remounting again, displayed the fresh value 4. Navigating the target iframe replaced the document; reopening and selecting the new component with the same ID did not restore the old pin. Pinning, unpinning, then reopening left no pin or restored selection. Chrome transport and session storage were simulated; this does not establish installed-Chrome lifecycle behavior.

Only paths and exact component/document metadata enter Chrome session storage. The existing `storage` permission is reused. Browser restart and extension reload/update clear this storage.

## v0.5.1

The first VueTweak release includes the five inspector features from [PR #9](https://github.com/kostia7alania/vuetweak/pull/9). The local build passed `pnpm check`, 44 tests, `pnpm build`, `pnpm zip` and package validation. Both locale summaries match the listing draft.

The renamed candidate displayed both localized popup headers at 790 × 585. The nested production Vue fixture exercised field search, copy, pin, component outline, Console exposure and release, and edit/undo in Vue 2 and 3. The local v0.5.1 archive and this candidate differ only in the manifest version. Chrome extension transport and clipboard were simulated. These checks do not establish cross-origin access or store approval.

The published [v0.5.1 ZIP](https://github.com/kostia7alania/vuetweak/releases/tag/v0.5.1) matched the local package, 247836 bytes (SHA-256 `450088669d71f82b2c8430f9663c5aba91afe9deb600c9c9746207ebb165778b`). All seven icon files matched across the source directory and local development and production builds.

## v0.5.0

| Area | Actual evidence |
| --- | --- |
| Automated checks | 44 tests pass, including state filtering, unambiguous copy paths, exact/preview snapshots, pin identity, document navigation, bounds and Console ownership |
| Search and copy | Production Vue 2/3 browser fixture: nested key/path/value filter revealed matches. Clipboard comparisons matched numeric value, read-only computed JSON and `data.settings["a.b"]["0"]`. Incomplete/cyclic data is labelled preview |
| Session pins | A pinned nested path and active filter survived a deliberately delayed Refresh. Editing a pinned Vue 3 setup value through the normal guarded editor changed rendered count 2 → 7; Undo restored 2. Selected iframe navigation removed old state/filter/pins before another Refresh |
| Component outline | Explicit highlight and component hover drew the selected DemoCard bounds rather than the frame; DOM showed pointer-events:none and the component label. Lease, stale cleanup, fragments and boxless roots have focused automated tests |
| Frame Console | Explicit expose/check/release passed for public Vue 2 and Vue 3 child instances. Replacing `$vs0` with a page-owned value and then releasing preserved the page value. No official `$vm0` slot was changed |
| Independent review | Separate reviewer checked all five features. Three findings were fixed: selected iframe navigation, scalar leaf expansion and display:contents bounds. Final static review found no remaining blockers in scope |

The browser used real production Vue 2.7.16 and Vue 3.5.47 with a mock Chrome transport. Clipboard reads above belonged to the test harness and compared synthetic values only; the extension implements clipboard writes, not reads. Native installed-Chrome permission behavior remains separate. The component outline is bounded to 80 rectangles in the frame viewport; it does not infer CSS occlusion or separately outline a Teleport nested under a boxed root. `$vs0` deliberately stays available after the inspector closes and can be released explicitly. No dependency or permission was added for these features.

## v0.4.1

| Area | Actual evidence |
| --- | --- |
| Automated checks | 27 passing tests: probe, frame visuals, locale fallback and manual-scan async lifecycle; Biome, Steiger, native TypeScript and package validation pass |
| Refresh feedback | Nuxt UI loading-auto owns the spinner. Browser fixture with a visible 800 ms mock-transport switch showed disabled Refresh, computed animation `spin` and scanning status; completion restored the button, animation `none`, timestamp and result |
| Contextual help | Nuxt UI tooltips use a 200 ms provider delay, bounded width and overlay layering. Refresh and modal Save help observed in the browser; modal Escape dismissed the editor with help open. Type-menu help is forced closed: one Escape closes the menu and leaves inline editing active; the next Escape cancels the draft |
| Checkbox cursor | Computed cursor was `pointer` on both the Boolean control and its label |
| Actual production Vue | Official Vue 2.7.16 `vue.min.js` and Vue 3.5.47 `vue.global.prod.js` in nested frames: 4 components found, Vue 2 Boolean changed and undone, Vue 3 setup count 2 → 7 → Undo 2; actual target DOM changed |
| Distribution | Version 0.4.1 is built by the tag-triggered GitHub workflow; see the release and run for publication status |

The earlier real-Vue fixture used **development Vue runtimes** with a **production extension bundle**. The production-runtime check above is a separate later test. Vue 2 came from the official npm tarball with verified SHA-512; its runtime SHA-256 was `3c1d4b0c549e8de9d4a9bafb12ab70b6a1ac747d07293b98c5b25b6632999afd`. Vue 3 came from the installed package; its production runtime SHA-256 was `1b419f3d6630a59dedf1151e1f391cdb368fbf54eb1e0d6fac6a7261e948e96f`. The Chrome transport was mocked, so this is not proof of installed cross-origin permissions or official Devtools frontend integration.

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

Published packages are listed in [GitHub Releases](https://github.com/kostia7alania/vuetweak/releases). No Chrome Web Store submission or approval is established. Promotional boards contain labelled illustrative UI, not installed-extension captures.

Some production builds omit the runtime references needed for discovery. Closed Shadow DOM and components without instances have limits. Props may be overwritten by parents; edits can trigger application effects. Manual Devtools attach cannot reconstruct build-stripped instrumentation.

The compiled editor smoke check does not establish Escape behavior of the installed Chrome action popup. Chromium 159 has a regression test for cancellation with `preventDefault`; installed-popup keyboard verification was interrupted by manual browser use. The side panel was visibly open with an exact Vue 3 component after extension restart.

The final affordance fixture measured all visible enabled button/checkbox hit boxes at least 24 × 24 CSS px, with pointer cursors. Frame/component selection and disclosure retained separate action names. After compacting, the 790px inspector header measured about 57px tall in one row, the search block 72px, and the sidebar 240px wide. These sampled checks are not a full accessibility conformance audit.
