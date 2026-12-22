# Airfly

Fast, offline file, photo, camera and clipboard sharing between devices on the same local network (Wi-Fi / LAN). Open Airfly in a browser on any phone, tablet or computer connected to the same network and share files instantly, with no internet connection and no account required.

## Features

- **File sharing:** drag and drop files or whole folders and share them with every device on the network (up to 2 GB per file, 20 files per upload).
- **Gallery & preview:** browse shared files by type (photos, videos, documents, archives), preview photos in a lightbox, and stream video/audio.
- **Bulk ZIP download:** select several files and download them as one ZIP.
- **Camera share:** take a photo with the device camera and share it right away.
- **LAN clipboard:** send text, links or code snippets from one device to another.
- **Live device list:** see which devices are connected right now (WebSocket based).
- **QR connect:** scan a QR code with your phone to open Airfly on it.
- **PIN protection:** set a 4-digit PIN that every device must enter before downloading, previewing or deleting files. The PIN is enforced by the server.
- **Sound notifications, minimal mode, storage meter and transfer history.**

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Motion, lucide-react
- **Backend:** Node.js, Express, `ws` (WebSocket), multer (uploads), JSZip

## Download & use (no setup needed)

Airfly comes as a single-file app. Run it on **one** computer; every other device just opens it in a browser.

1. Download the file for your computer from the [Releases](../../releases) page:

   | Computer | File |
   |----------|------|
   | Windows (64-bit) | `Airfly-windows-x64.zip` |
   | Mac with Apple Silicon (M1/M2/M3/M4) | `Airfly-macos-arm64.tar.gz` |
   | Mac with Intel chip | `Airfly-macos-x64.tar.gz` |
   | Linux (64-bit) | `Airfly-linux-x64.tar.gz` |
   | Linux on ARM (e.g. Raspberry Pi 4/5) | `Airfly-linux-arm64.tar.gz` |
   | Android phone or tablet | `Airfly-android.apk` (see below) |

2. Extract it and run the app:
   - **Windows:** double-click **`Install-Airfly.bat`** to install Airfly with Desktop and Start Menu shortcuts (no admin rights needed), or just double-click `Airfly-windows-x64.exe` to run it without installing. If SmartScreen appears, click **More info → Run anyway**. Allow access on **private networks** when Windows Firewall asks.
   - **macOS:** in Terminal run `xattr -d com.apple.quarantine Airfly-macos-*` once, then double-click the file (or run `./Airfly-macos-arm64`).
   - **Linux:** `chmod +x Airfly-linux-x64 && ./Airfly-linux-x64`
3. Airfly opens in your browser automatically. The window shows the address for other devices, e.g. `http://192.168.1.5:3000`.
4. On phones, tablets and other computers on the **same Wi-Fi**, open that address (or scan the QR code in the app).
5. Keep the Airfly window open while sharing; close it to stop.

Shared files are saved in the **Airfly Shared** folder in your home folder.

### Android app

1. Download `Airfly-android.apk` on the phone and open it. If Android asks, allow your browser or file manager to **install unknown apps**.
2. Make sure Airfly is running on a computer on the same Wi-Fi.
3. Open the Airfly app and tap **Find Airfly on this Wi-Fi**, or type the address the computer shows (e.g. `192.168.1.5:3000`).

The app remembers the computer, lets you pick files or take photos to share, and saves downloads to **Downloads/Airfly**. Press Back on the main screen to connect to another computer.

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

Requires [Bun](https://bun.sh).

```bash
bun install
bun run build:desktop            # all platforms
bun run build:desktop windows    # only Windows
```

The executables are written to `release/`.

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
| `AIRFLY_NO_BROWSER` | (empty) | Set to `1` so the desktop app does not open a browser on start. |

## Project structure

```
server.ts               Express + WebSocket server (uploads, downloads, clipboard, PIN)
app.ts                  Entry point of the single-file desktop app
scripts/build-desktop.ts  Builds the desktop apps for every platform
scripts/build-android.sh  Builds the Android app
android/                Android app (connects to Airfly on a computer)
public/                 App icon, PWA manifest and service worker
src/App.tsx             Main app state and layout
src/components/         UI components (upload zone, gallery, clipboard, camera, ...)
src/utils/              Device detection, formatting and sound helpers
src/types.ts            Shared TypeScript types
uploads/                Shared files are stored here in development (git-ignored)
```

## Notes

- Shared files, clipboard items and the PIN are kept in memory. Restarting the server clears the list (uploaded files remain on disk).
- The **Network Scanner**, **Wi-Fi scanner** and **Bluetooth** panels currently show demo data; browsers cannot scan networks or other devices directly.
