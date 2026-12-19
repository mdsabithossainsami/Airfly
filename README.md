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

## Getting started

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

### Configuration

Copy `.env.example` to `.env` if you want to change the defaults:

| Variable  | Default | Description |
|-----------|---------|-------------|
| `PORT`    | `3000`  | Port the server listens on. |
| `APP_URL` | (empty) | Optional public URL shown in the connect dialog. |

## Project structure

```
server.ts               Express + WebSocket server (uploads, downloads, clipboard, PIN)
src/App.tsx             Main app state and layout
src/components/         UI components (upload zone, gallery, clipboard, camera, ...)
src/utils/              Device detection, formatting and sound helpers
src/types.ts            Shared TypeScript types
uploads/                Shared files are stored here at runtime (git-ignored)
```

## Notes

- Shared files, clipboard items and the PIN are kept in memory. Restarting the server clears the list (uploaded files remain in `uploads/` on disk).
- The **Network Scanner**, **Wi-Fi scanner** and **Bluetooth** panels currently show demo data; browsers cannot scan networks or other devices directly.
