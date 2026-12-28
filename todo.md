# Popup Tips (Demo Parity + Pro) — TODO

## Goal
Port all demo notification tips into the current Volume Booster popup with production-quality behavior, adapted to this product (MV3/Addonova, real shortcut/branding/links).

## Demo reference
- 4 tips with `id`, `priority`, `minUsages`, localized title/message.
- Show highest-priority eligible tip not dismissed; dismiss persists (`used` ids in storage); `usages` counter gates visibility.
- Tips:
  1. Rate/like (`minUsages: 15`, `priority: 1`)
  2. Keyboard shortcut (`minUsages: 3`, `priority: 750`)
  3. Use keys 0-6 to set volume (`minUsages: 7`, `priority: 500`)
  4. Adjust volume with arrow keys (`minUsages: 12`, `priority: 250`)

## Plan
- [x] Analyze demo tip data/behavior.
- [x] Add base notification UI (markup/styles) and one shortcut tip.
- [x] Replace single-tip logic with full tip engine (usages + priority + minUsages + dismissed ids + legacy id migration).
- [x] Add all 4 tips, adapted to Volume Booster:
  - [x] Shortcut tip: `Alt+Shift+V` (real manifest command).
  - [x] Rate tip: real review link (`__REVIEW_LINK__` / runtime), opens via existing URL handler.
  - [x] Keys 0-6 tip: implement 0-6 volume presets in popup (real feature) + tip copy.
  - [x] Arrow keys tip: global arrow-key volume adjust in popup + tip copy.
- [x] Update popup markup/hooks for dynamic tip rendering.
- [x] Add notification rich-content styles (links/lists) for dark/light themes.
- [x] Update i18n keys for all locales (`src/_locales/*.i18n`).
- [x] Validate (`npm run validate`) and smoke-check.

## Notes
- Adapted demo’s Speaker Booster/Firefox/Ctrl+Shift+6 content to Volume Booster’s real shortcut/name/review link.
- `0-6` and arrow-key tips are backed by actual popup keyboard handling.
