<div align="center">
<h1>
   <sub>
      <img src="https://raw.githubusercontent.com/addonova/klak/refs/heads/main/public/icons/normal.svg" height="38" width="38">
   </sub>
   Volume Booster - Increase sound
</h1>

| Browser   | Install from ... | Status |
| :-------: | ---------------- | ------ |
| <img src="https://raw.githubusercontent.com/addonova/.github/refs/heads/main/profile/image/browser/edge.png" alt="Get Klak - New Tab for Microsoft Edge"> | <a href="https://microsoftedge.microsoft.com/addons/detail/klak-new-tab/efhdkicldnpbahdeonlddciolplijoeh">Edge Add-ons</a> | Stable & Development Versions Available
| <img src="https://raw.githubusercontent.com/addonova/.github/refs/heads/main/profile/image/browser/firefox.png" height="50" alt="Get Klak - New Tab for Firefox"> | <a href="https://addons.mozilla.org/en-US/firefox/addon/klak-new-tab/">Opera Add-ons</a> | Stable & Development Versions Available
| <img src="https://raw.githubusercontent.com/addonova/.github/refs/heads/main/profile/image/browser/chrome.png" alt="Get Klak - New Tab for chrome"> | <a href="https://chromewebstore.google.com/detail/klak-new-tab/aiedbcgelehdnojllldckpdjfkpmehap">Chrome Web Store</a> | Stable & Development Versions Available
| <img height="45" src="https://raw.githubusercontent.com/addonova/.github/refs/heads/main/profile/image/browser/naver.png" alt="Get Volume Booster for Whale"> | <a href="https://store.whale.naver.com/detail/djmgomdnfkdfgcdfllpfdmfoidoaajbe/">Whale Store</a> | Stable & Development Versions Available
| <img src="https://raw.githubusercontent.com/addonova/.github/refs/heads/main/profile/image/browser/github.png" height="50" alt="Get Klak - New Tab through GitHub"> | <a href="https://github.com/addonova/klak/releases">GitHub - Releases</a> | Development versions on Chromium MV3, Micreosoft Edge, and NAVER Whale.

</div>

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
