# Building Airfly yourself

Everything here is for people who want to run Airfly from its source code. To only use it, download it from the [front page](../README.md).

**Built with:** React 19, TypeScript, Vite, Tailwind CSS, Motion and lucide-react for what you see; Node.js, Express, `ws` (WebSocket), multer (uploads) and JSZip for the part that sends the files.

## Run it

Requirements: Node.js 20+ (or Bun).

```bash
# install dependencies
npm install        # or: bun install

# start in development mode (Express + Vite dev server)
npm run dev
```

Then open `http://localhost:3000` on this computer. On other devices on the same Wi-Fi, open `http://<this-computer's-LAN-IP>:3000` (or scan the QR code from the app header).

### Production build

```bash
npm run build
NODE_ENV=production npm start
```

### Build the desktop apps

Requires [Bun](https://bun.sh) and Node.js 20+.

```bash
bun install
npm run build:windows            # Windows app (Electron): release/Airfly-windows-x64.zip
bun run build:desktop macos linux  # single-file apps for macOS and Linux
```

The Windows installer `Airfly-Setup-windows-x64.exe` is only built when `npm run build:windows` runs on Windows (GitHub Actions does this). Everything is written to `release/`.

### Build the Android app

```bash
sudo apt-get install default-jdk android-sdk-platform-23 aapt apksigner zipalign dalvik-exchange
./scripts/build-android.sh
```

This writes `release/Airfly-android.apk` (no Gradle or Android Studio needed). The first build creates a signing key in `~/.airfly/`; keep it, because phones only accept updates signed with the same key. To sign with your own key set `AIRFLY_KEYSTORE`, `AIRFLY_KEYSTORE_PASS` and `AIRFLY_KEY_ALIAS`. For GitHub releases, save the keystore (base64) and its password and alias as the repository secrets `AIRFLY_KEYSTORE_BASE64`, `AIRFLY_KEYSTORE_PASS` and `AIRFLY_KEY_ALIAS`. Publishing a GitHub release also builds them automatically and attaches them to the release (see [release.yml](../.github/workflows/release.yml)).

### Configuration

Copy `.env.example` to `.env` if you want to change the defaults:

| Variable  | Default | Description |
|-----------|---------|-------------|
| `PORT`    | `3000`  | Port the server listens on. |
| `APP_URL` | (empty) | Optional public URL shown in the connect dialog. |
| `AIRFLY_DATA_DIR` | `uploads/` (dev) or `~/Airfly Shared` (app) | Folder where shared files are stored. |
| `AIRFLY_NO_BROWSER` | (empty) | Set to `1` so the desktop app does not open a window on start. |
| `AIRFLY_ALLOWED_HOSTS` | (empty) | Extra host names (comma separated) Airfly accepts, if you reach it by a custom name. IP addresses, `localhost` and `*.local` always work. |

## Project structure

```
server.ts               Express + WebSocket server (uploads, downloads, clipboard, PIN)
app.ts                  Entry point of the single-file desktop app
scripts/build-windows-app.mjs  Builds the Windows app and installer
scripts/build-desktop.ts  Builds the single-file apps for macOS and Linux
electron/main.cjs       The Windows app: runs the server and shows Airfly in its window
scripts/build-android.sh  Builds the Android app
scripts/windows/        Windows installers (install.ps1, Install-Airfly.bat) and the app icon
android/                Android app (connects to Airfly on a computer)
public/                 App icon, PWA manifest and service worker
src/App.tsx             Main app state and layout
src/components/         UI components (upload zone, file list, clipboard, devices, ...)
src/utils/              Device detection, formatting and sound helpers
src/types.ts            Shared TypeScript types
uploads/                Shared files are stored here in development (git-ignored)
```

## Notes

- Shared files, the activity log and the computer's name are saved in the shared folder (`.airfly-state.json`) and survive a restart. Clipboard items and the PIN are kept in memory only.
