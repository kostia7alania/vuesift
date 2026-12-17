# Product marketing context

**Document version:** v4
**Last updated:** 2026-12-17

| Item | Decision/evidence |
| --- | --- |
| Brand | VueTweak |
| Descriptor | Vue Component Inspector & State Editor |
| Store title | VueTweak: Vue Inspector & State Editor |
| Tagline | Inspect. Tweak. See it live. |
| Audience | Developers debugging legacy or mixed-version Vue apps, embedded apps and deployed pages they cannot readily rebuild. English discovery is the working hypothesis. Russian is secondary. |
| Job | Find the running component in the right frame, inspect or change its state, and undo the change when needed. |
| Category | Independent Vue component inspector and state editor for Chrome |
| Voice | Brief, visual and concrete. Describe observed behavior and name the compatibility condition. |
| Identity | Original green V with a purple slider on a navy background. |
| Search evidence | [Google Autocomplete and worldwide Google Trends](../docs/research/search-intent.md). Absolute monthly volume is unknown. |
| Competitors | Official Vue DevTools, Vue Inspector, InstaVue and Vue Devtools Unlocker. See [competitor evidence](../docs/research/competitors.md). |
| Business model | Pricing and commercial metrics are undecided. |

## Positioning

**Inspect. Tweak. See it live.**

Vue 2 & 3 in DEV and PROD. Even in nested iframes. Pick an iframe on the page and find the Vue 2 or Vue 3 component inside it. Inspect props, data, setup and computed values. Edit a supported value, see what the app accepted and undo the last edit while the value is still current.

The founder built VueTweak to debug an embedded app in a legacy portal when existing tools missed the target iframe. Lead with that workflow. VueTweak finds live components directly across permitted nested frames, even when the Vue DevTools panel is unavailable. Production builds that retain the necessary runtime references need no rebuild.

After finding the right frame, show how to highlight a component, filter by key, path or value, pin a field, and copy a value or path. Console access is explicit and scoped to the frame.

InstaVue also uses direct discovery for Vue 2. Unlocker re-enables the hook for the official panel. Vue DevTools v9 prereleases handle frames separately. Avoid claims of exclusivity, speed or universal compatibility. [Competitor evidence](../docs/research/competitors.md).

## Proof

These observations predate the rename.

- In the founder’s legacy portal, an InstaVue screenshot shows `No Vue apps detected` for the target iframe. Screenshots from the same portal show the prototype finding components and offering state editing. The founder reported that Vue Devtools Unlocker also missed the app. This is one case.
- Installed Chrome showed 91 components in that application and four components across nested Vue 2 and Vue 3 test frames.
- A Node contract models a Vue 3 production root with dev-only references omitted.
- A browser fixture used the compiled extension with Vue 2.7.16 and Vue 3.5.47 production runtimes in nested iframes. It found four components and verified rendered changes and undo for a Vue 2 boolean prop and a Vue 3 setup counter. Chrome transport was mocked. An earlier fixture used Vue development runtimes. [Validation](../VALIDATION.md).

Chrome may require separate host access for an iframe. Computed values are read-only. Undo restores the field value but cannot reverse side effects triggered by the app. Inspection and editing run locally, with no backend or telemetry.

## Changelog

- v4 (2026-12-17) records the VueTweak name, slider icon and tagline. Leads with the founder’s iframe debugging workflow and shows how to check an edit and undo it.
- v3 (2026-12-17) adds the screenshot-backed InstaVue result and editable state in the same legacy portal.
- v2 (2026-12-17) puts direct runtime discovery, exact iframe selection and guarded undo at the center. Records the production Vue fixture, installed Chrome observations and the limits of comparative evidence.
- v1 (2026-12-17) initial context from shipped prototype, competitor research and Google query signals.
