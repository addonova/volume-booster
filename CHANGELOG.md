# Changelog

All notable changes to Volume Booster are documented in this file.

## [Unreleased] - 2027-01-01


## [1.3.0] - 2026-12-29

### Added

- Speaker icon now toggles mute and restores the previous per-tab volume level, even after reopening the popup.
- Direct dragging on the EQ curve in the Bands tab to adjust band levels in real time with touch or mouse.

- Lofi EQ preset with a cassette icon, localized across all supported locales (17 presets in total).

### Changed

- Removed the `<all_urls>` host permission and declared `activeTab` for invocation-scoped tab capture.
- Replaced `innerHTML` for localized tip messages with whitelisted DOM construction.
- Removed DevTools/context-menu key blocking from the popup.
- Simplified fullscreen window state synchronization in the background script.

### Fixed

- Normalized popup-window `tabId` values to numbers so closing a captured tab releases its audio stream and badge immediately.

## [1.2.9] - 2026-12-28

### Added

- 10-band equalizer (31 Hz – 16 kHz) with smooth filter gain transitions and per-tab EQ state.
- Presets/Bands tabs in the EQ modal, an interactive SVG EQ curve, a Flatten button, and double-click-to-reset on individual band sliders.
- Localized strings for the new EQ modal controls across all supported locales.

### Changed

- Replaced the 3-band bass/mid/treble audio graph with a 10-band biquad filter chain while keeping bass, mid, and treble quick controls mapped to bands.
- Updated the default popup window height to 650px.
- Enabled minified builds and switched the `dev` script to Chrome.

### Fixed

- Tab-scoped pending EQ values so applying EQ before an audio stream is created does not leak between tabs.
- Removed the Firefox install link from the README to match supported browser targets.
