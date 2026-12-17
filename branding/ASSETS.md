# VueTweak identity

The original V doubles as a slider. Its violet thumb represents a live state change. The overlapping windows on the cover show a Vue 3 component inside a Vue 2 checkout. The example uses fictional values.

- Source artwork and palette live in `scripts/brand_assets.py` and `tokens.json`.
- `symbol.svg` and the dark and light wordmarks are vector exports.
- Chrome uses PNGs in `public/icons/`. The 16 px toolbar mark has a solid thumb. The store icon has a 96 px tile plus 16 px of transparent space on each side.
- `cover.png` is the GitHub cover. `brand-board.png` is the identity sheet.
- Store illustrations live in `docs/chrome-web-store/assets/`. Use real screenshots of the installed extension separately for the listing.

Run `python3 scripts/brand_assets.py` on macOS with Pillow and the system Arial and Menlo fonts. No fonts or rendering libraries ship with the extension.

## Interface

Use the Nuxt UI theme in `src/app/style.css` for the inspector and the live demo. The work surface is graphite (#0B1014), with #11191F panels, #19232B raised controls and #2C3B45 dividers. Use mint (#62E4B7) for selection, edits and primary actions. Iris (#AFA5FF) identifies pinned fields and secondary detail. Reserve monospace for code, paths and values.

Carry the V and its slider into the demo object. Connect motion to a gesture, keep repeated actions immediate and respect reduced motion. When controls change, check both languages in a narrow panel and a 790 × 585 popup. Refresh the landing page and case screenshots from a disposable production build.
