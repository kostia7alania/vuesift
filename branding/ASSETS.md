# VueSift identity assets

Original nested-frame focus mark. It is not the official Vue logo.

- Editable source: `symbol.svg`, `wordmark-dark.svg`, `wordmark-light.svg`.
- Runtime PNG icons: `../public/icons/{16,32,48,128,256,512}.png`. The 128 icon has a 96px square artwork area with 16px transparent padding.
- Store promotions: `../docs/chrome-web-store/assets/promo-440x280.png`, `promo-1400x560.png`.
- Preview: `brand-board.png`.
- `tokens.json` contains the shared colour palette and naming.

The product UI on the board and marquee is an **illustration with synthetic data**, not an installed-extension screenshot. Obtain real screenshots before submitting a store listing. No search-volume chart, install count or competitor superiority claim is pictured.

Regeneration: `python3 scripts/brand_assets.py`. This development-only script uses an existing Pillow installation and macOS Arial fonts; no extension runtime dependency is added.
