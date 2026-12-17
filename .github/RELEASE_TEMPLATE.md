**Inspect. Tweak. See it live.**

Vue 2 & 3 in DEV and PROD. Even in nested iframes.

Download **VueTweak-Chrome.zip** to inspect Vue 2 and Vue 3 components and edit live state in Chrome. Production builds must retain references to component instances.

Pick a frame and press `/` to find the component. The tree marks your selection. Pinned fields stay together and Undo names the field you changed. Pin a field, copy its value or path, and undo an edit while the value still matches. You can also expose the component in the frame’s Console on demand.

Pinned fields survive reopening the popup and reloading the same page when its frame and component tree path can be identified. Values are read again; edits are never replayed. Browser restart or extension reload/update clears pins.

Use **Put on page** to keep selected fields in a compact floating panel after closing the popup. Toggle booleans and numeric 0/1, edit JSON inline, or undo the last accepted change. Matching page reloads restore controls with fresh values. Remove unavailable controls from the inspector’s control list.

New in 0.8.0: compact controls, an explicit Auto/RU/EN language menu, optional scanning under Additional actions, and draggable/resizable on-page controls.

Chrome 116 or newer on macOS, Windows and Linux.

[Interactive demo and installation guide](https://kostia7alania.ru/tools/vuetweak/) · [По-русски](https://kostia7alania.ru/tools/vuetweak/ru/)

## Install in Chrome

1. Download the Chrome ZIP below and extract it.
2. Open `chrome://extensions` and enable Developer mode.
3. Choose Load unpacked and select the extracted folder containing `manifest.json`.

This package is for manual installation in Chrome. Chrome Web Store publication and approval are separate.
