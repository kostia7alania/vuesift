# Architecture

```mermaid
flowchart LR
  U[Popup: user selects a component] --> F[webNavigation: current tab frames]
  F --> S[scripting: packaged probe in MAIN world]
  S --> V[Vue runtime in each permitted document]
  V --> J[Serializable component/state snapshot]
  J --> U
  U -->|manual save or undo + expected value| S
```

## Runtime boundary

`popup.js` enumerates frames, requests optional origin access, renders results and keeps undo history in popup memory. It targets `documentId` after the first successful injection; the probe also checks a per-document token. Asynchronous selection responses are guarded by a UI revision.

`probe.js` exports one self-contained `inspectVue(request)` function. Its document-local registry holds stable weak IDs and a live instance map, cleared on rescan. Discovery uses Vue 2 DOM references/children, Vue 3 app/internal-instance references and vnode subtrees, plus open Shadow DOM. Aggregated devtools hooks are filtered to the current document to avoid duplicate child-frame apps.

## Operations

| Request | Successful result |
| --- | --- |
| `{op:"scan"}` | `{ok:true,token,url,components,truncated}` |
| `{op:"detail",token,id}` | `{ok:true,component:{id,name,sections}}` |
| `{op:"set",token,id,scope,key,kind,text,expected:{kind,text}}` | `{ok:true,applied,before,after,component}` |

Errors return `{ok:false,error}`. `kind` is `json` or `undefined`; `scope` is an editable existing section (`props`, `data`, `setup`). IDs and tokens are opaque; never infer them from framework UIDs or iframe names.

Snapshots carry previews and editable flags. Save compares the current serialized value to `expected`, parses the replacement, writes through Vue 2 `$set` or Vue 3 state, requests an update and reads the actual result after the next tick. `ok:true` only means the operation completed; `applied:false` means the app rejected or transformed the requested value. Undo uses the same guarded write contract.

## Limits and privacy

The extension cannot promise discovery in Vue builds that omit internal references, functional components without instances, closed Shadow DOM or frames without host access. Traversal/snapshot limits are explicit in `probe.js`; truncated values must never be silently rewritten. Props may be replaced by their parent, and reactive writes can trigger the application's own effects.

No backend or data upload exists. State snapshots/history live in popup memory; the page registry lasts until navigation/reload. Package contents are allowlisted by `scripts/package.py`; research, branding, test fixtures and agent instructions are not shipped as runtime code.
