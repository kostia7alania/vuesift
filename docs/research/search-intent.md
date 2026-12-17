# Search evidence and naming

Collected 2026-12-17. The working hypothesis is that developers worldwide will discover the extension primarily in English, with Russian as a second language. No paid campaigns or targeting were changed.

## Google data

The [Google Trends export](google-trends-2026-12-17.json) covers worldwide web search over the past 12 months. HYPD AI compared five terms in one request. The scale measures relative interest from 0 to 100. The counts below show how many of the 53 weekly rows have a reported value.

| Term | Weeks with data | Use |
| --- | --- | --- |
| vue devtools | 42 | Category language in descriptions and troubleshooting |
| vue inspector | 18 | Store title and component inspection |
| vue debugger | 1 | Secondary wording only |
| vue state inspector | 0 | Too little reported interest to estimate demand |
| vue devtools not showing | 0 | Troubleshooting topic suggested by Autocomplete |

Nulls remain null. Coverage differs strongly by term, and several later weeks have no reported values. Do not treat null as zero, compare averages over unequal coverage, infer a demand ratio, or read the output as proof of a market decline. No absolute monthly volume, CPC or keyword difficulty was obtained. Those require a specified country/language and a separate keyword-volume lookup.

## Google Autocomplete

The English suggestions below were collected without specifying a country.

- `vue devtools` returned `vue devtools chrome extension`, `vue devtools not showing in chrome`, `vue devtools v6`, `vue devtools install`.
- `vue inspector` returned `vue inspector chrome`, `vue component inspector`, `vue js inspector`, `vue devtools component inspector`.
- `vue debug` returned `vue debugger chrome`, `vue debug extension`, `vue debug tools`, `vue debug reactivity`.
- `vue iframe` often leads to implementation questions, so use it to show the workflow in the summary and demo.

Check [Google suggestions for vue devtools](https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=vue%20devtools). Suggestions depend on context and are not a ranking by search volume. [Google explanation](https://support.google.com/websearch/answer/7368877?hl=en).

## Decision

| Use | Wording |
| --- | --- |
| Brand | VueTweak |
| Descriptor | Vue Component Inspector & State Editor |
| Store title | VueTweak: Vue Inspector & State Editor |
| Tagline | Inspect. Tweak. See it live. |

VueTweak points to a small live edit. The title pairs the observed phrase `vue inspector` with the editing function. Show what that means in a demo. Pick a nested iframe, inspect a Vue 2 or Vue 3 component, change a value and undo it. Compatible production builds retain the references needed to do this without rebuilding.

The initial search found no direct match for the previous name, VueSift. This finding applies only to that name. The Trends comparison measured category terms only. No trademark or domain clearance is established. Previously rejected names include [VueScope](https://github.com/VUEScope), [StatePeek](https://federicocalo.dev/en/dev-tools/extensions/statepeek) and [FrameProbe](https://www.frameprobe.com/).

See the [Google Trends scale](https://support.google.com/trends/answer/4365533?hl=en), [Keyword Planner](https://support.google.com/google-ads/answer/3022575?hl=en) and [competitor research](competitors.md).
