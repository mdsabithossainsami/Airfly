Fast, offline file, photo, camera and clipboard sharing between devices on the same Wi-Fi / local network. No internet or account needed.

## Install on Windows (no SmartScreen warning)

Open **PowerShell** and paste:

```powershell
irm https://raw.githubusercontent.com/mdsabithossainsami/Airfly/main/scripts/windows/install.ps1 | iex
```

Airfly is installed for your user with Desktop and Start Menu shortcuts and starts right away. Run the same line again to update. Allow **Private networks** when Windows Firewall asks.

## Download

| Computer | File |
|----------|------|
| Windows 10/11 (64-bit) | `Airfly-Setup-windows-x64.exe` (installer) or `Airfly-windows-x64.zip` |
| Mac with Apple Silicon (M1/M2/M3/M4) | `Airfly-macos-arm64.tar.gz` |
| Mac with Intel chip | `Airfly-macos-x64.tar.gz` |
| Linux (64-bit) | `Airfly-linux-x64.tar.gz` |
| Linux on ARM (e.g. Raspberry Pi 4/5) | `Airfly-linux-arm64.tar.gz` |
| Android phone or tablet | `Airfly-android.apk` |

**Windows (manual):** run `Airfly-Setup-windows-x64.exe`, or extract the zip and double-click `Install-Airfly.bat`. Files downloaded with a browser show SmartScreen once: click **More info → Run anyway**.

**macOS:** extract, run `xattr -d com.apple.quarantine Airfly-macos-*` once in Terminal, then open the file.

**Linux:** extract, then `./Airfly-linux-x64`.

Airfly opens in its own app window (no browser, no terminal) and shows the address for other devices (for example `http://192.168.1.5:3000`) in the **Devices** tab. Open it on phones and other computers on the same Wi-Fi.

**Android:** install `Airfly-android.apk` (allow "Install unknown apps" when asked), open it and tap **Find Airfly on this Wi-Fi**. On iPhone, open the address in Safari and use **Share → Add to Home Screen**.

## What's new in 1.3.0
- Simpler layout: four tabs (Files, Clipboard, Devices, Activity) and a clean file list with photo thumbnails
- Device names: on first start Airfly asks what to call the device and suggests one (the computer's name, or the phone's model in the Android app)
- Shared files are kept after Airfly restarts, keep their real names in the Airfly Shared folder, and files you copy into that folder are shared automatically
- "Open folder" button on the computer running Airfly
- Videos and music play right inside Airfly
- Delete now asks first
- Uploads run three at a time, choosing the same file again works, and dropping large folders no longer skips files
- Desktop notification when a file arrives while Airfly is in the background
- Airfly tells you when a new version is out
- Android app: share photos, videos, files or text to Airfly from any app (Gallery, Files, WhatsApp, ...)
- Android app: lists every computer running Airfly by name, and searches again by itself when the computer's address changed

## What's new in 1.2.0
- Windows: Airfly is now a real desktop app with its own window, icon, taskbar entry and installer. No terminal, no browser and no `localhost` page
- Opening Airfly again brings its window to the front instead of starting a second copy
- Downloads on the computer go straight to the Downloads folder
- Copy buttons and the camera now work on phones (they did nothing before on the Wi-Fi address)
- Android app: downloaded files keep their real names (also Bangla and other non-English names)
- Fixed the header overlapping on narrow windows and the light scrollbar on Windows

## What's new in 1.1.0
- New look: cleaner layout, stat cards and a simpler navigation
- Rename your device from the top bar on any screen size
- Transfer summary: sent, downloaded, total, average, live and peak speed
- Activity log with size, speed and duration of every upload and download
- Real disk space in the Storage tab
- Quit button for the desktop app
- One-line PowerShell installer for Windows without the SmartScreen warning
- Security: PIN lockout after wrong tries, protection against other websites using Airfly (Origin and DNS-rebinding checks), uploaded HTML/SVG files are never opened inside Airfly, security headers and input limits
- Removed the demo-only Network Scanner, Wi-Fi scanner and Bluetooth panels

## Features
- Share files and whole folders with every device on the network (up to 2 GB per file)
- Gallery with photo lightbox and video/audio streaming
- Bulk ZIP download
- Camera share and LAN clipboard (text, links, code)
- Live list of connected devices and QR code connect
- 4-digit PIN protection, enforced by the server

## Known limitations
- The file list, clipboard, activity log and PIN reset when Airfly is closed (shared files stay in the `Airfly Shared` folder).
- The apps are not code-signed, so browser downloads show a warning the first time on Windows and macOS.
