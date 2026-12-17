# Product marketing context

**Document version:** v3
**Last updated:** 2026-12-17

| Item | Decision/evidence |
| --- | --- |
| Brand | VueSift |
| Descriptor | Vue State Inspector |
| Store title | VueSift: Vue Inspector & State Editor |
| Audience | Developers debugging legacy or mixed-version Vue apps, embedded apps and deployed pages they cannot readily rebuild. English discovery is the working hypothesis. Russian is secondary. |
| Job | Find the running component in the right frame, inspect or change its state, and undo the change when needed. |
| Category | Independent Vue component inspector and state editor for Chrome |
| Voice | Brief, visual and concrete. Describe observed behavior and name the compatibility condition. |
| Identity | Nested frames plus focus point. Mint and iris on midnight, with an original mark. |
| Search evidence | Google autocomplete and worldwide Google Trends. Absolute monthly volume is unknown. |
| Competitors | Official Vue DevTools, Vue Inspector, InstaVue and Vue Devtools Unlocker. See [competitor evidence](../docs/research/competitors.md). |
| Business model | Pricing and commercial metrics are undecided. |

## Positioning

**Inspect the Vue app already running in Chrome.** VueSift follows live Vue 2 and Vue 3 component references in each permitted document without needing the official DevTools frontend. It can inspect compatible production builds without a rebuild. Choose the exact iframe on the page, inspect props, data, setup and computed, and edit supported values with guarded local undo.

Lead with the combination of direct discovery, mixed Vue versions and exact frame selection. InstaVue also uses runtime discovery for Vue 2. Unlocker re-enables the hook for the official Vue panel. Vue DevTools v9 prereleases add frame-aware transport. Broad claims about first, only, fastest or best support are outside the available evidence. [Competitor evidence](../docs/research/competitors.md).

## Proof

- Installed Chrome showed four components across nested Vue 2 and Vue 3 test frames. On one legacy application the owner was debugging, VueSift showed 91 components.
- In the owner’s legacy portal, an InstaVue screenshot shows `No Vue apps detected` for the target iframe. VueSift screenshots from that application show discovered components and editable state. The owner also reported that Vue Devtools Unlocker failed to surface the app. The evidence covers this specific workflow.
- A Node contract models a Vue 3 production root with dev-only references omitted.
- A browser fixture used the compiled VueSift bundle with Vue 2.7.16 and Vue 3.5.47 production runtimes in nested iframes. It found four components and verified rendered changes and undo for a Vue 2 boolean prop and a Vue 3 setup counter. Chrome transport was mocked. An earlier fixture used Vue development runtimes. [Validation](../VALIDATION.md).

Production discovery requires retained runtime references. Grant host access for frames when Chrome requires it. Computed is read-only, and supported edits affect the live app and can trigger its own effects. Inspecting and editing run locally, with no backend or telemetry.

## Changelog

- v3 (2026-12-17) adds the screenshot-backed InstaVue result and editable state in the same legacy portal.
- v2 (2026-12-17) puts direct runtime discovery, exact iframe selection and guarded undo at the center. Records the production Vue fixture, installed Chrome observations and the limits of comparative evidence.
- v1 (2026-12-17) initial context from shipped prototype, competitor research and Google query signals.
