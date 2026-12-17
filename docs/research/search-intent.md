# Search evidence and naming

Collected 2026-12-17. Audience hypothesis: international Vue developers, English first, Russian second. No paid campaigns or targeting were changed.

## Google data

[Raw Google Trends result](google-trends-2026-12-17.json): worldwide web search, past 12 months, five terms in the same request, via HYPD AI. Scale is relative interest 0–100, not searches per month.

| Term | Observed signal | Use |
| --- | --- | --- |
| vue devtools | Most consistently reported series in this comparison | Category language in description and troubleshooting |
| vue inspector | Reported in part of the period | Store title and component-inspection message |
| vue debugger | Only a single non-null weekly point | Secondary wording; insufficient basis for a demand estimate |
| vue state inspector | Provider reports too little interest | Descriptive product identity; not a proven volume keyword |
| vue devtools not showing | Provider reports too little interest | Troubleshooting intent, not volume-led naming |

Nulls remain null. Coverage differs strongly by term, and several later weeks have no reported values. Do not treat null as zero, compare averages over unequal coverage, infer a demand ratio, or read the output as proof of a market decline. No absolute monthly volume, CPC or keyword difficulty was obtained. Those require a specified country/language and a separate keyword-volume lookup.

## Google Autocomplete

English suggestions, no country specified:

- `vue devtools`: `vue devtools chrome extension`, `vue devtools not showing in chrome`, `vue devtools v6`, `vue devtools install`.
- `vue inspector`: `vue inspector chrome`, `vue component inspector`, `vue js inspector`, `vue devtools component inspector`.
- `vue debug`: `vue debugger chrome`, `vue debug extension`, `vue debug tools`, `vue debug reactivity`.
- `vue iframe` often leads to implementation questions, so it is a functional differentiator rather than the main acquisition phrase.

Reproduce: [Google suggestions for vue devtools](https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=vue%20devtools). Suggestions depend on context and are not a ranking by search volume. [Google explanation](https://support.google.com/websearch/answer/7368877?hl=en).

## Decision

Brand: **VueSift**. Product descriptor: **Vue State Inspector**. Store title: **VueSift: Vue Inspector & State Editor**. Tagline: **Find the component. Inspect the state.**

The brand is distinct from the official Vue DevTools name; the title contains the observed inspector category plus the actual editing function. The descriptor states the product's job without claiming a measured search volume for that exact phrase.

Initial exact-name searches did not identify a direct VueSift tool. This is not trademark or domain clearance. Rejected collisions include [VueScope](https://github.com/VUEScope), [StatePeek](https://federicocalo.dev/en/dev-tools/extensions/statepeek) and [FrameProbe](https://www.frameprobe.com/).

Sources: [Google Trends scale](https://support.google.com/trends/answer/4365533?hl=en), [Keyword Planner](https://support.google.com/google-ads/answer/3022575?hl=en), [competitor research](../../docs/research/competitors.md).
