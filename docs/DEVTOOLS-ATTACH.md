# Manual Vue DevTools registration

VueTweak inspects live components without the Vue DevTools panel. To request registration separately, select a component in a permitted frame and click **Vue DevTools**. This requires a compatible installed hook. Check the Vue panel to see whether the application appeared.

| Runtime | Action | Limit |
| --- | --- | --- |
| Vue 2 | Enable the base constructor's `config.devtools`, emit `init` | Vue DevTools v6 is required when v7+ is detected. A hook injected after framework initialization may lack live instrumentation. |
| Vue 3 | Discover the existing root from the mount container's `_vnode.component`; supply a missing debug `_instance` alias; emit `app:init` | Registration cannot restore build-stripped instrumentation or missing metadata. Live component/timeline events may remain unavailable. |

The returned attachment object is `{version, requested, alreadyRegistered, limited, events}`. `requested:true` confirms that hook events were sent, not that the Devtools frontend connected. `limited:true` is deliberately conservative: registering an app does not prove ongoing instrumentation. Existing records and per-hook runtime tracking prevent duplicate initialization on repeated clicks. Synchronous failures roll back debug fields where possible; emitted events and external listeners cannot be undone.

The v6 detector notification uses that version's existing bridge. It is sent in the current document and to an accessible same-origin top document only; inaccessible origins are skipped. There is no automatic replay on scan, reload or navigation. Configuration changes last until the app or page replaces the runtime.

## Source contracts

- Vue 3.5.13 [mount/root metadata](https://github.com/vuejs/core/blob/v3.5.13/packages/runtime-core/src/apiCreateApp.ts#L375-L383).
- Vue 3.5.13 [renderer container `_vnode`](https://github.com/vuejs/core/blob/v3.5.13/packages/runtime-core/src/renderer.ts#L2242-L2258).
- Vue 3.5.13 [`app:init` payload](https://github.com/vuejs/core/blob/v3.5.13/packages/runtime-core/src/devtools.ts#L84-L90) and [vnode symbols](https://github.com/vuejs/core/blob/v3.5.13/packages/runtime-core/src/vnode.ts#L61-L69).
- Vue DevTools v6 [detector bridge](https://github.com/vuejs/devtools-v6/blob/main/packages/shell-chrome/src/detector-exec.js).

Contract tests use small runtime models to verify discovery, event payloads, idempotence, missing/incompatible hook errors and rollback. Actual installed Devtools frontend integration is a separate browser check.

## Native Chrome DevTools

An ordinary extension cannot open a closed native DevTools window or reliably select an app in a different extension's panel. Click **Inspector** to open VueTweak’s own side panel with the selected frame and component. Choose **Pick frame** there to select a different frame on the page.

Chrome exposes a [DevTools extension page](https://developer.chrome.com/docs/extensions/how-to/devtools/extend-devtools) after DevTools opens. Experimental [CDP Target.openDevTools](https://chromedevtools.github.io/devtools-protocol/tot/Target/#method-openDevTools) requires a browser debugging session unavailable to ordinary extensions. The existence of that protocol method does not grant it through `chrome.debugger`.

Vue DevTools v9 prereleases added frame-aware transport; this does not establish compatibility with every app or with legacy Vue 2. Use Vue DevTools v6 for Vue 2. [Official releases](https://github.com/vuejs/devtools/releases).
