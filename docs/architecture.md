# Architecture

```mermaid
flowchart TD
  E[src/entrypoints: popup + sidepanel] --> A[src/app: Nuxt UI shell + style]
  A --> P[pages/inspector/model.ts: state + undo]
  P --> B[pages/inspector/api: typed frame bridge]
  P --> S[shared/lib: localization]
  B --> S
  B -->|executeScript MAIN| J[Self-contained probe.ts]
  J --> V[Vue runtime in each permitted document]
  W[Unlisted widget: closed ShadowRoot] -->|typed runtime messages| R[Page-control worker]
  R --> B
```

## FSD Lite

`app/App.vue` provides the Nuxt UI `UApp` shell and UI-kit locale. `ui/InspectorPage.vue` owns the header, main layout and footer, composing `FrameList`, `StatePanel` and `ValueEditor`. `model.ts` owns reactive UI state, async selection revisions and undo; `types.ts` defines page types as type aliases. `api/frameBridge.ts` targets Chrome frames/documents and returns typed JSON results. `shared/lib` provides localization without importing the page layer. Public icons/locales live in `public/`.

The probe is TypeScript compiled by WXT. Chrome serializes the compiled `inspectVue` function for execution in the inspected page. All runtime helpers must stay inside it; only type imports may live outside. The Node tests strip types through the native `node:module` API and exercise that same function.

## Page-world protocol

| Operation | Result on completion |
| --- | --- |
| `scan` | Document token, URL, component summaries, truncation flag |
| `detail` | Component sections and field snapshots |
| `fields` | Only explicitly requested fields, without evaluating unrelated computed getters |
| `set` | Before/after snapshots, actual `applied` result, refreshed detail |
| `attach` | Compatible-hook registration request and explicit limitations |
| `bounds` | Component DOM rectangles for the isolated-world highlight overlay |
| `exposeConsole` | Explicitly expose the selected public instance as `window.$vs0` in its document |
| `releaseConsole` | Remove the extension-owned reference if still unchanged |

Errors return `{ok:false,error}`. `set` includes `{id,token,scope,key,kind,text,expected:{kind,text}}`; kind is `json` or `undefined`. Computed is read-only. Use current `src/pages/inspector/types.ts` and the typed `inspectVue` entrypoint as the exact type contract.

The registry has stable weak IDs and a live instance map cleared on rescan. Discovery traverses exposed Vue 2/3 references, vnode/component trees and open Shadow DOM. Aggregated hooks are filtered to the current document. The transport retains `documentId`; the probe checks its token and current value before writing. Undo uses the same guarded write path.

## Build boundary

`wxt.config.ts` owns manifest configuration and disables the browser launcher. Vue/TypeScript popup code is bundled by WXT/Vite. The Nuxt UI Vite plugin and Tailwind CSS build the UI; Lucide icons are bundled locally. Header, main layout, footer and dialogs belong to the same migrated UI surface. No static content-script entrypoint is registered. Production has no web-accessible resources; development exposes only the widget renderer HTML for iframe HMR. The probe and unlisted page widget are invoked explicitly through scripting. A production background worker serves configured page controls and restores their widget after navigation. Development output is `.output/chrome-mv3-dev`, production output `.output/chrome-mv3`, archives `.output/*.zip`.

## Controls on the page

`pageControls.ts` owns inspector-side configuration and its manager; `pageWidget.ts` owns the widget's reads, draft and undo state. The dedicated `pageControlRuntime.ts` worker entry owns message validation, per-tab queues, frame resolution and exact live bindings. Its API module stores only control identifiers, scope/key, URL ancestry digests and binding metadata in Chrome session storage. No field values or edits are persisted.

In production, the unlisted `page-widget.js` mounts one closed ShadowRoot in the top document, using the inspector's Nuxt UI theme and a manual top-layer popover. It does not change the page's theme. Widget portals remain inside the shadow tree. `pageWidgetWindow.ts` uses VueUse for pointer gestures and cleanup; it handles keyboard actions and uses the geometry helpers for width limits and viewport clamping. Layout remains in memory for the current widget; no page content or CSS is modified. Only the small panel intercepts pointer events. A hidden document pauses its two-second field read timer; drafts and pending writes pause refresh. With no exported controls, the mount stays dormant and hidden with polling stopped. Re-injection wakes the owned mount, including when an older empty response was still pending.

Development uses the same widget UI in a WXT/Vite iframe for HMR. `pageWidgetDevHost.ts` owns the isolated top-document broker and closed-shadow host; `pageWidgetDevFrame.ts` owns the Vue renderer. The host validates the exact iframe window, extension origin and per-mount ready token before transferring a private port. The renderer checks a separate nonce before accepting it. The window messages establish the connection and transfer the port. Widget requests, results and layout updates travel through the port. The worker accepts widget requests only from the current top document and applies its existing operation guards. Removal of the host invalidates its port and handlers. This renderer and its resource declaration are excluded from production.

The worker accepts widget messages only from this extension's current top document. Inspector configuration has a separate popup/side-panel channel. Writes use the field's actual displayed expected value and exact document/token/component binding; the probe also checks the current frame URL immediately before mutation. A removed instance is not replaced by another at the same tree position in the same document. After document replacement, an existing bookmark can resolve again before reading fresh state. Undo is another explicit guarded write, not a replay queue. Read-only fields remain view-only. There are at most twelve configured controls per tab; the inspector manager can remove them even when their components are unavailable.

No backend or telemetry exists. Popup snapshots/undo are ephemeral; the page registry lasts until document navigation/reload. Reactive writes may trigger application effects. Some production Vue builds, closed Shadow DOM and components without instances remain undiscoverable. Attach does not reconstruct missing framework instrumentation.

## Native SFC checking

`pnpm typecheck` runs `tsc --noEmit --runExternalCode`. TypeScript 7.1.1-rc loads the locally installed `@vue/content-mapper` 4.0.0-alpha.13 for `.vue` files through `tsconfig.json`. This code execution is part of local type checking, not page-world script loading. Both checker packages are prereleases selected by the owner. The native checker rejects an intentionally invalid template; the restored source and Nuxt UI build pass locally.

## Frame selection and handoff

The persistent side panel uses the same app bootstrap as the popup. Page picking and hover outlines run as self-contained, on-demand ISOLATED-world functions, separately from the MAIN-world Vue probe. Captures have a short lease renewed by the inspector; closing the host releases click interception even if document teardown skips Vue unmount hooks.

The side-panel handoff stores only tab/window/frame/document/component identifiers, token and request ID in Chrome session storage. The receiving panel rescans and validates current document identity before selecting. Application state and URLs are never stored there. Auto discovery is optional and pauses during edits or writes; it does not replay state mutations.

UI-kit imports use the flat `shared/ui.ts` public facade. Authored and generated Nuxt UI utility classes use Tailwind 4 `tw:` prefix; variants follow the prefix. Biome and Steiger validate the code independently of native TypeScript.

## Editing controls

Top-level booleans save through a checkbox; the adjacent pencil accepts other JSON types. Primitive fields edit inline; structured values use the kit dialog above the sidebar stacking layer. Both use the same expected-value guarded write and undo path. Escape closes the active editor layer; the type menu handles its own Escape first. The flat `shared/lib.ts` segment owns the reactive Auto/EN/RU preference in Chrome local storage. The popup, side panel, widget and worker subscribe to changes. UI-owned notices resolve their message at render time; external errors stay literal. Switching language preserves selections, timestamps and drafts.

## State tools and Console

State filtering stays in the inspector view. Pin bookmarks live in Chrome session storage without field values, edits or raw URLs. A stable bookmark combines the tab, a SHA-256 digest of the full root-to-frame URL chain (including query and fragment), and the component name/position path through the tree. It survives a page reload with new document, frame and component IDs. A changed URL chain or component path does not match. Indistinguishable sibling frames, opaque ancestry and truncated trees use exact-document fallback with a visible tooltip explaining the limit.

Restoring a pin only reads fresh state. Live operations still require the current document ID and token; saved edits are never replayed. The initial scan can restore the most recently pinned selection; a later user selection or explicit side-panel target takes priority. Browser restart and extension reload, disable or update clear session storage. Copy actions write to the clipboard on request. The extension does not read the clipboard. Field snapshots carry `isLossless` to distinguish exact JSON from previews.

Console exposure runs in the selected document’s MAIN world. It refuses an existing page-owned `$vs0` and releases only the unchanged extension-owned property. The page reference can remain after the inspector closes until explicitly released or the document navigates. Select the corresponding frame in DevTools to access it.
