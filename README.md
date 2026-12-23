# Airfly

Fast, offline file, photo, camera and clipboard sharing between devices on the same local network (Wi-Fi / LAN). Open Airfly in a browser on any phone, tablet or computer connected to the same network and share files instantly, with no internet connection and no account required.

## Features

- **File sharing:** drag and drop files or whole folders and share them with every device on the network (up to 2 GB per file, 20 files per upload).
- **File list & preview:** a simple list with photo thumbnails, filters (photos, videos, documents, other) and search. Photos, videos and music open right inside Airfly.
- **Bulk ZIP download:** select several files and download them as one ZIP.
- **Camera share:** on phones, the Camera button takes a photo and shares it right away.
- **Shared folder:** shared files are kept with their real names in the **Airfly Shared** folder and stay shared after a restart. Files you copy into that folder are shared automatically. The computer running Airfly has an **Open folder** button.
- **LAN clipboard:** send text, links or code snippets from one device to another.
- **Live device list:** see which devices are connected right now (WebSocket based).
- **Device names:** on first start Airfly asks what to call the device and suggests a name (the computer's name, or the phone's model in the Android app). Click the name at the top to change it later. Every device sees the new name right away.
- **Transfer summary:** total sent and downloaded, number of transfers, average, live and peak speed.
- **Activity log:** every upload and download with size, speed, duration, sender and receiver, with search and filters.
- **Storage:** real free disk space on the computer running Airfly and how much Airfly uses.
- **QR connect:** scan a QR code with your phone to open Airfly on it, or copy one of the listed addresses.
- **PIN protection:** set a 4-digit PIN that every device must enter before downloading, previewing or deleting files. The PIN is enforced by the server, and too many wrong tries lock it for a while.
- **Real Windows app:** Airfly for Windows is a normal desktop app with its own window, icon and Start Menu entry. No browser, no terminal and no `localhost` address to open. A Quit button closes it.
- **Notifications:** sounds, and a desktop notification when a file arrives while the Airfly window is in the background.
- **Update check:** the computer running Airfly and the Android app say when a new version is on GitHub.

## Security

- Works only on your local network; nothing is sent to the internet.
- Optional server-side PIN with lockout after repeated wrong attempts (5 tries, then a growing wait).
- Requests from other websites are refused (Origin check and DNS-rebinding protection), so a web page you visit cannot use Airfly behind your back.
- Uploaded HTML, SVG and other active files are never opened inside Airfly; they are only downloaded.
- Security headers (no framing, no MIME sniffing, no referrer), size limits for messages and clipboard text, cleaned-up file and device names.
- Only the computer running the desktop app can quit it or see the folder path.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Motion, lucide-react
- **Backend:** Node.js, Express, `ws` (WebSocket), multer (uploads), JSZip

## Download & use (no setup needed)

Run Airfly on **one** computer; phones use the Android app or a browser, and other computers a browser.

### Windows: one-line install (recommended, no SmartScreen warning)

Open **PowerShell** (press Start, type `PowerShell`, press Enter) and paste:

```powershell
irm https://raw.githubusercontent.com/mdsabithossainsami/Airfly/main/scripts/windows/install.ps1 | iex
```

This downloads the latest Airfly, installs it for your user in `%LOCALAPPDATA%\Programs\Airfly` (no admin rights), adds Desktop and Start Menu shortcuts and an entry in **Settings → Apps** for uninstalling, and starts it. Run the same line again to update.

Why no warning? Windows SmartScreen shows "Windows protected your PC" for any app downloaded with a browser that is not signed with a paid code-signing certificate. Files that PowerShell downloads are not marked as "from the internet", so the warning does not appear. (If you download the zip or `Airfly-Setup-windows-x64.exe` with a browser instead, click **More info → Run anyway** once.)

### Other computers and manual download

1. Download the file for your computer from the [Releases](../../releases) page:

   | Computer | File |
   |----------|------|
   | Windows 10/11 (64-bit) | `Airfly-Setup-windows-x64.exe` (installer) or `Airfly-windows-x64.zip` |
   | Mac with Apple Silicon (M1/M2/M3/M4) | `Airfly-macos-arm64.tar.gz` |
   | Mac with Intel chip | `Airfly-macos-x64.tar.gz` |
   | Linux (64-bit) | `Airfly-linux-x64.tar.gz` |
   | Linux on ARM (e.g. Raspberry Pi 4/5) | `Airfly-linux-arm64.tar.gz` |
   | Android phone or tablet | `Airfly-android.apk` (see below) |

2. Extract it and run the app:
   - **Windows:** run `Airfly-Setup-windows-x64.exe`, or extract the zip and double-click **`Install-Airfly.bat`** (no admin rights needed; `app\Airfly.exe` also runs without installing). If SmartScreen appears, click **More info → Run anyway**. Allow access on **private networks** when Windows Firewall asks.
   - **macOS:** in Terminal run `xattr -d com.apple.quarantine Airfly-macos-*` once, then double-click the file (or run `./Airfly-macos-arm64`).
   - **Linux:** `chmod +x Airfly-linux-x64 && ./Airfly-linux-x64`
3. Airfly opens in its own window. (On macOS and Linux it uses an Edge, Chrome or Brave app window if one is installed, otherwise the default browser.) The **Devices** tab shows the address for other devices, e.g. `http://192.168.1.5:3000`.
4. On phones, tablets and other computers on the **same Wi-Fi**, open that address (or scan the QR code in the app).
5. To stop Airfly, close its window or click the **Quit** (power) button. Opening Airfly again while it runs just brings up its window.

Shared files are saved in the **Airfly Shared** folder in your home folder.

### Android app

1. Download `Airfly-android.apk` on the phone and open it. If Android asks, allow your browser or file manager to **install unknown apps**.
2. Make sure Airfly is running on a computer on the same Wi-Fi.
3. Open the Airfly app and tap **Find Airfly on this Wi-Fi**, or type the address the computer shows (e.g. `192.168.1.5:3000`).

If several computers run Airfly, the app lists them by name. It remembers the computer, searches again by itself if the computer's address changed, lets you pick files or take photos to share, and saves downloads to **Downloads/Airfly**. Press Back on the main screen to connect to another computer.

You can also send to Airfly from any app: tap **Share** in Gallery, Files, WhatsApp and so on, and choose **Airfly**.

### iPhone / iPad (home-screen app)

Open the Airfly address in Safari, then **Share → Add to Home Screen**. Airfly then opens from its own icon like a normal app. (Android phones can do the same from Chrome: **⋮ → Add to Home screen**.)

## Getting started (development)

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

This writes `release/Airfly-android.apk` (no Gradle or Android Studio needed). The first build creates a signing key in `~/.airfly/`; keep it, because phones only accept updates signed with the same key. To sign with your own key set `AIRFLY_KEYSTORE`, `AIRFLY_KEYSTORE_PASS` and `AIRFLY_KEY_ALIAS`. For GitHub releases, save the keystore (base64) and its password and alias as the repository secrets `AIRFLY_KEYSTORE_BASE64`, `AIRFLY_KEYSTORE_PASS` and `AIRFLY_KEY_ALIAS`. Publishing a GitHub release also builds them automatically and attaches them to the release (see `.github/workflows/release.yml`).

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
- The apps are not code-signed. On Windows use the one-line PowerShell install to avoid the SmartScreen warning; fully removing it for browser downloads needs a paid code-signing certificate.
