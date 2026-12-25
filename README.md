<p align="center"><img src="images/banner.svg" alt="Airfly: phone to computer, computer to phone, over your own Wi-Fi" width="100%"></p>

<p align="center">
  <a href="../../releases/latest/download/Airfly-Setup-windows-x64.exe"><img src="https://img.shields.io/badge/Windows-4F46E5?style=for-the-badge" alt="Download for Windows" height="42"></a>
  &nbsp;
  <a href="../../releases/latest/download/Airfly-android.apk"><img src="https://img.shields.io/badge/Android-15803D?style=for-the-badge&logo=android&logoColor=white" alt="Download for Android" height="42"></a>
  &nbsp;
  <a href="#-install"><img src="https://img.shields.io/badge/Mac-334155?style=for-the-badge&logo=apple&logoColor=white" alt="Download for Mac" height="42"></a>
  &nbsp;
  <a href="#-install"><img src="https://img.shields.io/badge/Linux-B45309?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux" height="42"></a>
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/mdsabithossainsami/Airfly?label=version&color=4F46E5" alt="Newest version"></a>
  <img src="https://img.shields.io/github/downloads/mdsabithossainsami/Airfly/total?label=downloads&color=4F46E5" alt="Downloads">
  <img src="https://img.shields.io/badge/account-not%20needed-4F46E5" alt="No account needed">
</p>

**Airfly** sends photos, videos, files and text between your phone, tablet and computer. Only **one computer** needs the app. Every other device just opens a page, or scans a QR code. Your files stay on your own Wi-Fi and never go through a stranger's server.

<p align="center"><img src="images/hero.jpg" alt="Airfly on a laptop, a tablet and a phone, all showing the same shared files" width="100%"></p>

## 🐝 See it fly

<p align="center"><img src="images/send.webp" alt="A photo is sent from the phone, travels over the Wi-Fi and appears on the laptop" width="100%"></p>

1. **Open Airfly** on your computer.
2. **Scan the QR code** with your phone, or type the address it shows.
3. **Drop or pick files.** Every device on the Wi-Fi sees them right away.

<p align="center"><sub>Real screens of Airfly 1.3.0, filled with example files. The flying photo is drawn on top.</sub></p>

## ✨ What is inside

| | What you can do with it |
|:--|:--|
| 📁 **Files and folders** | Drop files or whole folders, up to 2 GB for each file and 20 files at a time. They keep their real names in the **Airfly Shared** folder and stay there after a restart |
| 🖼️ **Look before you download** | Small pictures in the list, filters and search. Photos, videos and music open right inside Airfly |
| 📦 **All in one ZIP** | Choose several files, or all of them, and download them as one ZIP |
| 📷 **Camera** | Take a photo on the phone and it is shared at once |
| 📋 **Shared clipboard** | Send a text, a link or a piece of code from one device to another |
| 📱 **Share from any Android app** | In Gallery, Files or WhatsApp: **Share → Airfly** |
| 🟢 **Who is here** | See every connected device by its name |
| 📊 **Activity** | Every upload and download, with size, speed and time |
| 🔒 **PIN** | Set four digits, and nobody opens, downloads or deletes a file without them. Set it again each time Airfly starts |
| 🔔 **Tells you** | A sound and a notification when a file arrives, and a note when a new version is out |

## 📸 A look inside

<table>
  <tr>
    <td width="50%"><img src="images/connect.jpg" alt="The QR code that connects a phone"><p align="center"><b>Scan, and you are in</b></p></td>
    <td width="50%"><img src="images/clipboard.jpg" alt="Texts and links shared between devices"><p align="center"><b>Text and links from device to device</b></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="images/devices.jpg" alt="The list of connected devices"><p align="center"><b>See who is connected</b></p></td>
    <td width="50%"><img src="images/activity.jpg" alt="The list of transfers with size and speed"><p align="center"><b>Every transfer, with its speed</b></p></td>
  </tr>
</table>

## 📥 Install

<details open>
<summary><b>🪟 Windows 10 / 11</b></summary>
<br>

**The easy way:** download [`Airfly-Setup-windows-x64.exe`](../../releases/latest/download/Airfly-Setup-windows-x64.exe) and run it. No administrator needed.

- Windows will probably show a blue **"Windows protected your PC"** box, because the file is not signed with a paid certificate. If you trust this page, press **More info → Run anyway**. If you are not sure, don't install it.
- When Windows Firewall asks, allow Airfly on **private networks**. Without that, phones cannot reach it.

**Or with one line:** open PowerShell from the Start menu and paste this. It downloads the newest Airfly, installs it for you alone and starts it. Run it again to update. You can [read the script](scripts/windows/install.ps1) first.

```powershell
irm https://raw.githubusercontent.com/mdsabithossainsami/Airfly/main/scripts/windows/install.ps1 | iex
```

There is also [`Airfly-windows-x64.zip`](../../releases/latest/download/Airfly-windows-x64.zip): unpack it, then run `app\Airfly.exe` without installing, or `Install-Airfly.bat` to install.

To remove it: Windows **Settings → Apps → Airfly**.

</details>

<details>
<summary><b>🤖 Android</b></summary>
<br>

You don't need the app: scanning the QR code is enough. With the app you can also share from Gallery, Files and other apps, and it finds the computer by itself.

1. On the phone, download [`Airfly-android.apk`](../../releases/latest/download/Airfly-android.apk) and open it. If Android asks, allow your browser to install apps this one time.
2. Start Airfly on a computer on the same Wi-Fi.
3. Open the app and tap **Find Airfly on this Wi-Fi**, or type the address that the computer shows, like `192.168.1.5:3000`.

Downloads go to **Downloads/Airfly**. If several computers run Airfly, the app lists them by name. Press Back on the main screen to change the computer.

</details>

<details>
<summary><b>📱 iPhone and iPad</b></summary>
<br>

Scan the QR code, or open the address in Safari. To keep it as an icon: **Share → Add to Home Screen**.

</details>

<details>
<summary><b>🍏 Mac</b></summary>
<br>

1. Download the file for your Mac: [Apple chip (M1 or later)](../../releases/latest/download/Airfly-macos-arm64.tar.gz) or [Intel](../../releases/latest/download/Airfly-macos-x64.tar.gz), and unpack it.
2. The file is not signed, so macOS blocks it. If you trust this page, open Terminal in that folder and run this once:

   ```bash
   xattr -d com.apple.quarantine Airfly-macos-*
   ```

3. Double-click the file. Airfly opens in an Edge, Chrome or Brave window if you have one, otherwise in your browser.

</details>

<details>
<summary><b>🐧 Linux</b></summary>
<br>

1. Download the file for your PC: [64-bit](../../releases/latest/download/Airfly-linux-x64.tar.gz) or [ARM, like a Raspberry Pi 4 or 5](../../releases/latest/download/Airfly-linux-arm64.tar.gz), and unpack it.
2. Start it (on ARM the file is called `Airfly-linux-arm64`):

   ```bash
   chmod +x Airfly-linux-x64 && ./Airfly-linux-x64
   ```

</details>

**To stop Airfly**, close its window or press the power button at the top. Is your download the real file? Compare it with `SHA256SUMS.txt` on the [release page](../../releases/latest).

## 🛡️ Is it safe?

- **Your files stay at home.** They go straight over your own Wi-Fi to the computer that runs Airfly. The only thing Airfly asks the internet is whether GitHub has a newer version.
- **Use it on a Wi-Fi you trust.** Everybody on the same Wi-Fi can open Airfly, and what is sent is not encrypted on the way, as with any page that starts with `http://`. With guests on your Wi-Fi, set a PIN. On public Wi-Fi, better don't use it.
- **The PIN is checked by the computer,** not only on the screen. After 5 wrong tries it locks for a while, longer each time.
- **Web pages cannot sneak in.** Requests from other websites are refused.
- **Nothing dangerous opens by itself.** Shared web pages and SVG files are only downloaded, never opened inside Airfly.
- **You don't have to believe me.** The whole source code is here.

## ❓ Something does not work?

| What you see | Try this |
|:--|:--|
| The phone cannot open the address | Are both on the **same Wi-Fi**? A guest Wi-Fi often keeps devices apart. A phone on mobile data cannot reach it either |
| It is the same Wi-Fi, but still nothing | Allow Airfly in Windows Firewall for **private networks** |
| No Wi-Fi around | Turn on the phone's hotspot and connect the computer to it |
| The address stopped working | The computer got a new one. Look in the **Devices** tab, or scan the code again |

Still stuck? [Tell me about it](../../issues).

## 🧰 For developers

Built with React, TypeScript and Node.js; the Windows app uses Electron. How to run it, build every version and change its settings: [**docs/BUILD.md**](docs/BUILD.md).

## 💙 More from me

[**Satas**](https://github.com/mdsabithossainsami/Satas), one calm app for the small jobs of your computer and phone · [**Dhaal**](https://github.com/mdsabithossainsami/Dhaal), blocks ads and trackers · [**DockFinder**](https://github.com/mdsabithossainsami/MyDockFinder), a dock and top bar for Windows
