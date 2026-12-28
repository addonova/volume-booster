# Build Instructions (Opera Submission)

## 1. OS version

No specific OS version is required by the project. Any OS that supports Node.js works (Windows, macOS, or Linux). Verified on Windows (win32 x64).

## 2. Tool versions

- **Node.js:** `>=20.19.0` (required by `addonova@1.2.5`; npm is included with Node.js). Verified with Node.js `v26.2.0` and npm `12.2.0`.
- **Dependencies:** `@addonova/browser` `0.4.0`, `addonova` `1.2.5` (pinned in `package.json` and `package-lock.json`).

## 3. Build steps

Open a terminal in the project root and run:

1. Install dependencies:
   ```bash
   npm ci
   ```
   (Use `npm install` if `npm ci` is unavailable or dependencies are not yet locked.)

2. Build the extension:
   ```bash
   npm run build
   ```
   This cleans the output and builds all browser targets, including Opera. For Opera only, run `npm run build:opera`.

3. Validate the build:
   ```bash
   npm run validate
   ```

4. Submit the Opera files from `dist/opera` (or create archives for all targets with `npm run pack`).
