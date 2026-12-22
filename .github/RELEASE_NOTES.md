Fast, offline file, photo, camera and clipboard sharing between devices on the same Wi-Fi / local network. No internet or account needed.

## Download

| Computer | File |
|----------|------|
| Windows (64-bit) | `Airfly-windows-x64.zip` (includes `Install-Airfly.bat`) |
| Mac with Apple Silicon (M1/M2/M3/M4) | `Airfly-macos-arm64.tar.gz` |
| Mac with Intel chip | `Airfly-macos-x64.tar.gz` |
| Linux (64-bit) | `Airfly-linux-x64.tar.gz` |
| Linux on ARM (e.g. Raspberry Pi 4/5) | `Airfly-linux-arm64.tar.gz` |
| Android phone or tablet | `Airfly-android.apk` |

**Windows:** extract the zip and double-click `Install-Airfly.bat`. Airfly gets Desktop and Start Menu shortcuts. If SmartScreen appears, click **More info → Run anyway**; allow **Private networks** when Windows Firewall asks.

**macOS:** extract, run `xattr -d com.apple.quarantine Airfly-macos-*` once in Terminal, then open the file.

**Linux:** extract, then `./Airfly-linux-x64`.

Airfly opens in your browser and shows the address for other devices (for example `http://192.168.1.5:3000`). Open it on phones and other computers on the same Wi-Fi.

**Android:** install `Airfly-android.apk` (allow "Install unknown apps" when asked), open it and tap **Find Airfly on this Wi-Fi**. Airfly must be running on a computer on the same Wi-Fi. On iPhone, open the address in Safari and use **Share → Add to Home Screen**.

## Features
- Share files and whole folders with every device on the network (up to 2 GB per file)
- Gallery with photo lightbox and video/audio streaming
- Bulk ZIP download
- Camera share and LAN clipboard (text, links, code)
- Live list of connected devices and QR code connect
- 4-digit PIN protection, enforced by the server
- Sound notifications, minimal mode, storage meter and transfer history

## Known limitations
- The Network Scanner, Wi-Fi scanner and Bluetooth panels show demo data.
- The file list, clipboard and PIN reset when Airfly is closed (shared files stay in the `Airfly Shared` folder).
- The apps are not code-signed, so Windows and macOS show a warning the first time.
