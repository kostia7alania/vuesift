# VueTweak agent guide

Read `README.md`, `docs/architecture.md`, then the owning source. Check branch/base/status before editing. The stack is WXT + Vue + TypeScript, organized as FSD Lite; there is no custom Python dev server or packager in the current workflow.

| Change | Owning files |
| --- | --- |
| App composition and style | `src/app/` |
| Popup mounting | `src/entrypoints/` |
| Page contracts | `src/pages/inspector/types.ts` |
| State, undo, async selection | `src/pages/inspector/model.ts` |
| On-page controls | `pages/inspector/pageControls.ts`, `pageWidget.ts`, `pageControlRuntime.ts` and their UI/API files |
| Chrome transport and probe | `src/pages/inspector/api/` |
| Shared helpers/localization | `src/shared/lib.ts`, `public/_locales/` |
| Manifest/build/dev behavior | `wxt.config.ts`, `package.json` |
| Engine contracts | `tests/probe.test.js` |
| Evidence/launch | `VALIDATION.md`, `docs/chrome-web-store/`, `branding/` |

## Preserve these contracts

- `api/probe.ts` is serialized into `MAIN` world. Keep helpers inside `inspectVue`; no imported closures. `types.ts` describe the boundary.
- Target documents by `documentId` plus the probe token. IDs are scoped to a document, never inferred from iframe names/framework UIDs.
- Save/undo checks the expected old value and type. Never replay rejected writes automatically. Report actual post-write state; `applied:false` is not a successful requested edit.
- Keep non-JSON/cyclic/sparse/custom array values and computed read-only; reject prototype-related property keys. Page-origin text must be escaped by Vue interpolation, never rendered with `v-html`.
- Devtools attach requires a compatible installed hook and reports a registration request with limits, not proof of connection or complete instrumentation.
- No eval, remote executable code, telemetry, stored credentials or automatic background state mutation. The page-control worker may write only in response to an explicit widget action, using the exact displayed binding and expected value. Keep per-origin host access optional. Do not add dependencies/permissions without a concrete need and owner approval.
- Preserve `webExt.disabled: true`. Do not introduce static content-script entrypoints or tab reloads into the dev workflow. The unlisted page widget is injected only for explicitly configured controls. Test browser changes on disposable fixtures first.
- Keep dependency direction `app` → `pages` → `shared`; shared code must not import a page. Update EN/RU locale keys together.

## Verify and report

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
pnpm zip
```

Use Node 26.15.0. `pnpm install --frozen-lockfile` runs WXT preparation; generated `.wxt/` and `.output/` are not source. Don't hand-edit their files or build output. Commit the lockfile when dependencies change.

Record actual checks in `VALIDATION.md`; model-based engine tests do not establish installed Chrome API/HMR/cross-origin behavior. Do not commit private page captures, credentials or session data. Report changed files, checks and material limits briefly. GitHub publication is not Web Store submission or approval.

## Vue and ownership conventions

- SFC order: `<template>`, then `<script setup lang="ts">`, then `<style>` if needed. This is an explicit owner preference and matches WMS component practice.
- Use `type` rather than `interface`. Keep shared page contracts in `pages/inspector/types.ts`; component-only prop/emits types stay with their component. `model` owns reactive state and actions, `api` owns Chrome transport, `ui` owns rendering.
- Keep single-page code in its page slice. Promote to `shared` only for actual reuse. Import slices through their public `index.ts`; a flat shared segment file is itself its public API. Avoid a global types dump.
- Use typed props/emits, props down and events up. Derive values with `computed`; justify watchers and async effects. Normal UI components do not mutate props. Manual page-world edits are isolated in the probe.
- Use the installed Nuxt UI component APIs, tokens and accessibility behavior for controls and overlays. Do not recreate modal focus, Escape handling or input primitives. Explicit imports keep dependencies visible. Check official docs/source before using props or slots.
- Use the `tw:` prefix on every Tailwind utility, including conditional classes and Nuxt UI `:ui` slot overrides. Put the prefix before variants, as in `tw:sm:flex-row`.
- Prefer Nuxt UI/Tailwind utilities and existing tokens. Keep necessary local CSS flat and component-owned; avoid tag chains, styling by IDs and unexplained `!important`. No preprocessor or wrapper component just for consistency.
- During review, check loading/empty/error states, keyboard focus, selection/search, slots, disabled controls and async completions against their original document/component. Test concrete behavior or regression risk, not folder structure or every conditional.
- Use concise Conventional Commits. Confirm the base, preserve existing work, inspect the actual diff and run this repository's checks before publishing. Do not copy WMS Jira/GitLab workflows, internal helpers, private URLs or its no-i18n rule.

These rules adapt the owner's WMS/shared engineering conventions to this public extension. They do not introduce dependencies on the private WMS repository.

## AI development references

Nuxt UI provides [AI/MCP documentation](https://ui.nuxt.com/docs/getting-started/ai/mcp) and component examples. Prefer the docs for the locked version or installed component source. Use the page architecture and exact protocol types above as context; never infer unverified APIs or mark installation, runtime behavior or store approval complete from a build alone.

Prefer `model.ts`, `types.ts` or `api.ts` when one cohesive file is enough. Avoid nested folders and re-export-only wrappers without a responsibility; keep the page public `index.ts`. A one-file segment is allowed when its boundary is useful.

## Functions, names and changes

- Prefer arrow functions and cohesive composables over classes. Keep `use...` for composables and action verbs for commands; data-returning helpers use `get...`, boolean-returning helpers use `getIs...`. The serialized `inspectVue` entrypoint keeps its named function contract.
- Name booleans with `is...`. With multiple operations, include what is loading/reading instead of ambiguous flags. Use constants for static values rather than no-argument getter functions.
- Prefer early returns and explicit inputs/outputs. Comments explain a reason or limit, not the next line. Keep validation and useful existing error handling when moving code.
- Verify real imports, types and kit props/slots. Before committing, inspect changed watchers, local type definitions, flex/layout CSS and direct third-party imports against actual responsibilities; these are review cues, not automatic violations.
- Compare visible behavior after migrations, including empty/loading/error, keyboard/Enter/Escape, pending input, disabled states, search semantics, selected items, slots and layout. A passing type check does not establish UI parity.

The foreign Vue runtime boundary in `probe.ts` uses a documented dynamic `RuntimeObject` type because the inspected app controls version-dependent internals. Keep protocol, registry and UI types explicit; do not spread that permissive type into normal UI code.

The worker imports the dedicated flat `pages/inspector/pageControlRuntime.ts` entry. Do not import the general UI index from the background entrypoint: WXT evaluates it in Node before building, and Vue/CSS imports do not belong there. Production widget styles stay in a closed ShadowRoot with `UApp :portal="false"`. Development uses an extension iframe for native WXT/Vite HMR; its HTML resource and isolated broker must stay out of production. Keep field payloads on the authenticated private port, retain the worker's exact top-document checks, and never reload an application tab for widget updates. Never change the host page theme or remove a host element based only on a matching selector. Background polling reads only exported fields through `fields`, never the entire component's unrelated computed getters. Keep an explicit removal path for unavailable controls.

Node is pinned in `.nvmrc`; synchronize `engines`, `devEngines` and CI when changing it. pnpm manages the declared Node runtime natively through `devEngines.runtime`; do not add bootstrap wrappers.

UI-kit components are exported through the flat public `shared/ui.ts` facade. Import them from that module in screens; keep real global plugin/locale setup in `app`. Use Tailwind utilities for straightforward layout and spacing; reserve scoped CSS for component-specific styling or interactions.

Quality commands: `pnpm check` runs Biome, Steiger, native TypeScript and metadata validation. `pnpm format` applies formatting. Keep Vue template/script/style order, `type` aliases and no `v-html`. `.vscode` recommends the matching tools and exposes dev/check/test/build/ZIP tasks.

Interactive controls need an obvious pointer cursor, hover and keyboard focus state, an accessible action name and a practical hit target (at least 24 × 24 CSS px for standalone controls). Keep selection and disclosure as separate actions in the frame/component tree. Use Nuxt UI theme slots for common affordances. Keep the root rem at 16px; set body text separately so Tailwind sizes keep their expected CSS dimensions. [Target size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum).

Use Nuxt UI `loading-auto` for async button feedback and show the real completion/error result. Never add artificial delays to production work just to keep a spinner visible. Fixture-only transport delays are test controls, not shipped behavior. Tooltips should explain actions concisely; opening an editor type menu must close its tooltips so Escape dismisses one editing layer at a time.

Keep checkbox indicators visually compact (16px); their transparent hit area may be 24px. Optional Auto scan belongs in Additional actions, not the main toolbar. Language changes must not remount inspectors/widgets or discard active drafts; persist only the language preference in local storage.
