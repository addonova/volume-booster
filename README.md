# Volume Booster - Increase sound

Boost volume up to 600% and control bass, mid, and treble on any tab. Built with
[Addonova](https://github.com/addonova/addonova).

## Scripts

- `npm run dev` — watch sources, build Chrome, and launch the browser.
- `npm run build` — build every configured target (`chrome`, `edge`, `opera`, `naver`).
- `npm run validate` — validate configuration, manifests, and locales.
- `npm run analyze` — report bundle inputs/outputs and total size.
- `npm run pack` — package a previous build as an archive.

## Load the extension

1. Build with `npm run build`.
2. Open `chrome://extensions` (or `edge://extensions`, `opera://extensions`).
3. Enable developer mode.
4. Choose **Load unpacked** and select `dist/<browser>`.

## Layout

- `src/entrypoints/background.js` — service worker: messaging, tab lifecycle,
  tab capture stream ids, badges, popup-window creation.
- `src/entrypoints/offscreen/` — offscreen document with the Web Audio graph
  (volume, bass, mid, treble, compressor).
- `src/entrypoints/popup/` — popup UI (slider, EQ modes, audible tab list,
  dark mode, window mode).
- `src/_locales/` — localized manifest and UI messages.
- `public/icons/` — extension icons and UI assets.
- `addonova.config.js` — browser targets and manifest defaults.

## Browser targets

`chrome`, `edge`, `opera`, and `naver` (Chromium-family). The store review link is
selected at build time from the active browser target.
