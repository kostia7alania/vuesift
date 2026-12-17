# Automatic extension reload

```sh
npm run dev
```

Load **`dist/dev`** once through `chrome://extensions` → Developer mode → Load unpacked. This separate extension is labelled **[DEV]** and requires Chrome 116+. Keep the terminal running.

Changing runtime JS, HTML, CSS, manifest, icons, locales or the dev worker template rebuilds that folder and notifies its service worker over a loopback WebSocket. The worker calls `chrome.runtime.reload()` only when its compiled digest differs from the new build. No eval, remote executable code, runtime dependencies or changes to the production manifest are used.

This is automatic **extension reload**, not state-preserving HMR. Chrome can close the popup during reload; reopen it to use the new code. Unsaved popup inputs and undo history are not preserved. Application tabs, iframe documents and their session/state are not reloaded or edited by the watcher. A normal VueSift edit can still trigger the application's own effects.

The development server binds to `127.0.0.1:8765` and only sends revision hashes. It serves no source files or application data. The WebSocket accepts Chrome-extension origins only. Data messages every ten seconds keep supported service workers active; a one-minute alarm can restore reconnection after the server has been stopped long enough for the worker to sleep. A brief restart normally reconnects in about a second; after sleep recovery may take up to a minute.

```sh
python3 scripts/dev.py --once       # build only
python3 scripts/dev.py --port 8766  # alternate loopback port
python3 -m unittest discover -s tests -p 'dev_test.py'
```

If the port is busy, stop the other dev server or use another port. On initial startup the server exits clearly rather than attaching to an unknown process. Ctrl-C stops it. Invalid JSON preserves the last complete dev build until fixed. The stable directory remains available for Chrome after stopping the process.

`npm run package` produces the production ZIP without `dev/`, localhost host access, the background reload worker or its alarms permission. Never submit `dist/dev` to the store.

Tests cover build separation, content-change detection, handshake/origin rejection and revision notification using temporary fixtures. An installed-Chrome end-to-end reload still needs verification after loading the dev folder.

Reference: [Chrome WebSocket service-worker support](https://developer.chrome.com/docs/extensions/how-to/web-platform/websockets), [runtime.reload](https://developer.chrome.com/docs/extensions/reference/api/runtime#method-reload).
