# VueSift agent guide

Read `README.md`, `docs/architecture.md`, then the owning source before editing. This is a dependency-free Chrome MV3 extension, not a Vue application.

## Change map

| Change | Owning files |
| --- | --- |
| Discovery, snapshots, writes | `probe.js`, `tests/probe.test.js` |
| Popup, async state, undo | `popup.js`, `popup.html`, `popup.css` |
| Permissions, entrypoints, locales | `manifest.json`, `_locales/` when present |
| Package | `scripts/package.py` |
| Local dev reload | `scripts/dev.py`, `dev/reload.js`, `tests/dev_test.py` |
| Store copy and evidence | `store/`, `VALIDATION.md` |

## Non-negotiable contracts

- `inspectVue` is serialized into `MAIN` world. Its helpers must stay inside the function; imported closures are unavailable there.
- Frame identity is `documentId` plus the probe's document token. Component IDs are scoped to that document. Never write to a replacement document after navigation.
- A write/undo requires the expected old value and type. Never retry or replay a rejected mutation automatically. Report actual post-write state, not attempted state.
- JSON cannot preserve every JavaScript value. Keep cycles, sparse/custom arrays and unsupported values read-only; reject prototype-related property names. Computed remains read-only.
- No `eval`, remote scripts, telemetry, background app-state mutation, or stored credentials. Render page-origin strings with `textContent`. Dev-only localhost revision messages may reload the extension, never tabs. Keep the dev worker and localhost permission out of production ZIPs.
- Keep host access optional and requested per origin by the user. Do not add permissions or dependencies without explaining the concrete need.
- Update existing locale keys together. Never present an unimplemented feature or unmeasured search volume as a fact.

## Verify and hand off

```sh
npm run check
npm test
python3 scripts/package.py
```

Run the smallest relevant checks. For UI/frame behavior, use a disposable fixture with synthetic data; never commit real page captures, documents, credentials or session state. A mock Chrome transport is not proof of installed-extension permissions. Record what was actually tested in `VALIDATION.md`.

Before committing, inspect the confirmed branch/base and diff. Keep fixes small and preserve nearby patterns. Report changed files, actual checks and material limits briefly. Publishing to GitHub does not establish a Web Store submission or approval.
