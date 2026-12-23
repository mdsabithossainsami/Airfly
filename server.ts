import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import os from 'os';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { spawn, spawnSync } from 'child_process';
import crypto from 'crypto';
import JSZip from 'jszip';

// When Airfly runs as the single-file desktop app (see app.ts), the built web
// app is embedded in the executable and handed over through this global.
const EMBEDDED_ASSETS = (globalThis as { __AIRFLY_ASSETS__?: Record<string, string> }).__AIRFLY_ASSETS__;

// When Airfly runs inside the Windows desktop app (electron/main.cjs), the app
// window is created by Electron and these hooks connect the two.
interface DesktopHost {
  distDir: string;
  onReady: (port: number) => void;
  onQuit: () => void;
  onError: (err: Error) => void;
  openFolder?: (dir: string) => void;
}
const DESKTOP_HOST = (globalThis as { __AIRFLY_HOST__?: DesktopHost }).__AIRFLY_HOST__;
const IS_DESKTOP_APP = Boolean(EMBEDDED_ASSETS || DESKTOP_HOST);

const APP_VERSION: string = process.env.AIRFLY_VERSION || process.env.npm_package_version || '1.3.0';
const PREFERRED_PORT = Number(process.env.PORT) || 3000;
let PORT = PREFERRED_PORT;
const UPLOADS_DIR =
  process.env.AIRFLY_DATA_DIR ||
  (IS_DESKTOP_APP ? path.join(os.homedir(), 'Airfly Shared') : path.join(process.cwd(), 'uploads'));

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

interface SharedFile {
  id: string;
  name: string;
  originalName: string;
  size: number;
  mimeType: string;
  category: 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';
  uploadedAt: string;
  uploaderId: string;
  uploaderName: string;
  uploaderDevice: string;
  uploaderDeviceType: 'pc' | 'mobile' | 'tablet';
  downloads: number;
}

interface ClipboardItem {
  id: string;
  text: string;
  type: 'text' | 'url' | 'code';
  createdAt: string;
  uploaderName: string;
  uploaderDeviceType: 'pc' | 'mobile' | 'tablet';
}

interface ConnectedDevice {
  id: string;
  name: string;
  deviceType: 'pc' | 'mobile' | 'tablet';
  os: string;
  ip: string;
  joinedAt: string;
  ws: WebSocket;
}

// In-memory state
const sharedFiles: Map<string, SharedFile> = new Map();
const clipboardItems: ClipboardItem[] = [];
const connectedDevices: Map<string, ConnectedDevice> = new Map();

// Optional access PIN. When set, downloading, previewing, zipping and deleting
// files requires the PIN (sent as the `x-airfly-pin` header or `?pin=` query).
let accessPin: string | null = null;

function isValidPin(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}

function requestPin(req: express.Request): string | undefined {
  const header = req.get('x-airfly-pin');
  if (header) return header;
  return typeof req.query.pin === 'string' ? req.query.pin : undefined;
}

function pinMatches(candidate: unknown): boolean {
  if (accessPin === null) return true;
  if (typeof candidate !== 'string' || candidate.length !== accessPin.length) return false;
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(accessPin));
}

// The real address of the connection (never a client-supplied header), used
// for PIN lockouts and to recognise requests from this computer itself.
function socketIp(req: { socket: { remoteAddress?: string } }): string {
  return (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}

function isLoopback(req: { socket: { remoteAddress?: string } }): boolean {
  const ip = socketIp(req);
  return ip === '127.0.0.1' || ip === '::1' || ip.startsWith('127.');
}

// Wrong PIN attempts per address: 5 tries, then a lockout that grows each time.
const pinFailures = new Map<string, { count: number; lockedUntil: number }>();

function pinLockSeconds(ip: string): number {
  const entry = pinFailures.get(ip);
  if (!entry) return 0;
  return Math.max(0, Math.ceil((entry.lockedUntil - Date.now()) / 1000));
}

function recordPinFailure(ip: string) {
  const entry = pinFailures.get(ip) ?? { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count % 5 === 0) {
    const minutes = Math.min(15, 2 ** (entry.count / 5 - 1));
    entry.lockedUntil = Date.now() + minutes * 60_000;
  }
  pinFailures.set(ip, entry);
}

/** Checks a PIN attempt. Sends the error response and returns false when it fails. */
function checkPinAttempt(req: express.Request, res: express.Response, candidate: unknown): boolean {
  if (accessPin === null) return true;
  const ip = socketIp(req);
  const wait = pinLockSeconds(ip);
  if (wait > 0) {
    res.status(429).json({ error: `Too many wrong PIN attempts. Try again in ${wait} seconds.`, retryAfter: wait });
    return false;
  }
  if (pinMatches(candidate)) {
    pinFailures.delete(ip);
    return true;
  }
  if (candidate !== undefined && candidate !== null && candidate !== '') recordPinFailure(ip);
  res.status(403).json({ error: 'PIN required' });
  return false;
}

/** Guards file routes when a PIN is set (PIN in `x-airfly-pin` header or `?pin=`). */
function pinGuard(req: express.Request, res: express.Response): boolean {
  return checkPinAttempt(req, res, requestPin(req));
}

// Accept only requests addressed to an IP address, localhost or this computer's
// name. This stops DNS-rebinding attacks from websites in the user's browser.
function isAllowedHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) return true;
  const host = hostHeader.trim().toLowerCase().replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return true;
  const name = os.hostname().toLowerCase();
  if (host === name || host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.home.arpa')) return true;
  const extra = [process.env.APP_URL, ...(process.env.AIRFLY_ALLOWED_HOSTS || '').split(',')]
    .map((v) => {
      try {
        return v && v.includes('://') ? new URL(v).hostname.toLowerCase() : (v || '').trim().toLowerCase();
      } catch {
        return '';
      }
    })
    .filter(Boolean);
  return extra.includes(host);
}

// Browsers send an Origin header with cross-site requests: only Airfly's own
// page may change things (stops other websites from deleting or uploading files).
function isSameOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Trims user-provided names and removes control characters. */
function cleanName(value: unknown, fallback: string, max = 40): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  return cleaned || fallback;
}

function cleanDeviceType(value: unknown): 'pc' | 'mobile' | 'tablet' {
  return value === 'mobile' || value === 'tablet' ? value : 'pc';
}

// ---- Transfer log & statistics -------------------------------------------
interface TransferRecord {
  id: string;
  kind: 'upload' | 'download' | 'zip';
  fileName: string;
  fileCount: number;
  bytes: number;
  durationMs: number;
  speedBps: number;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  at: string;
}

const HOST_ID = 'airfly-host';
const transfers: TransferRecord[] = [];
const transferTotals = {
  uploadedBytes: 0,
  downloadedBytes: 0,
  uploads: 0,
  downloads: 0,
  activeMs: 0,
  peakSpeedBps: 0,
  since: new Date().toISOString(),
};

// The name the computer running Airfly chose for itself (rename in the app)
let hostDisplayName: string | null = null;

function hostName(): string {
  return hostDisplayName || os.hostname();
}

function getTransferStats() {
  const totalBytes = transferTotals.uploadedBytes + transferTotals.downloadedBytes;
  return {
    ...transferTotals,
    totalBytes,
    transfers: transferTotals.uploads + transferTotals.downloads,
    averageSpeedBps: transferTotals.activeMs > 0 ? Math.round(totalBytes / (transferTotals.activeMs / 1000)) : 0,
  };
}

// Build a Content-Disposition header that works for non-ASCII file names.
function contentDisposition(type: 'inline' | 'attachment', filename: string): string {
  const asciiFallback = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `${type}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

// Helper to determine file category
function getFileCategory(mimeType: string, filename: string): SharedFile['category'] {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('word') ||
    mimeType.includes('sheet') ||
    mimeType.includes('presentation') ||
    mimeType.includes('text') ||
    filename.endsWith('.txt') ||
    filename.endsWith('.md') ||
    filename.endsWith('.pdf') ||
    filename.endsWith('.docx') ||
    filename.endsWith('.xlsx')
  ) {
    return 'document';
  }
  if (
    mimeType.includes('zip') ||
    mimeType.includes('tar') ||
    mimeType.includes('rar') ||
    mimeType.includes('7z') ||
    filename.endsWith('.zip') ||
    filename.endsWith('.tar.gz')
  ) {
    return 'archive';
  }
  return 'other';
}

// Helper to get Local Area Network IP addresses
function getLanIps(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];

  for (const interfaceName of Object.keys(interfaces)) {
    const netList = interfaces[interfaceName];
    if (!netList) continue;

    for (const net of netList) {
      // Skip over non-IPv4 and internal (i.e. 127.0.0.1) addresses
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }

  return ips.length > 0 ? ips : ['127.0.0.1'];
}

// ---------------------------------------------------------------- Shared folder
// Files are saved in the shared folder under their real names, and the list
// of files and the transfer history are kept in .airfly-state.json there, so
// both survive a restart. Files copied into the folder by hand are shared too.

const STATE_FILE = path.join(UPLOADS_DIR, '.airfly-state.json');
const TEMP_PREFIX = '.airfly-upload-';
const reservedNames = new Set<string>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function saveStateSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(writeState, 500);
}

function writeState() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  {
    const state = {
      version: 1,
      files: Array.from(sharedFiles.values()),
      transfers: transfers.slice(0, 300),
      totals: transferTotals,
      hostDisplayName,
    };
    const tmp = STATE_FILE + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify(state));
      fs.renameSync(tmp, STATE_FILE);
    } catch (err) {
      console.error('Could not save Airfly state:', err);
    }
  }
}

// Save pending changes when Airfly closes
process.on('exit', () => {
  if (saveTimer) writeState();
});

function loadState() {
  // Leftovers of uploads that were cut off
  for (const name of safeReaddir(UPLOADS_DIR)) {
    if (name.startsWith(TEMP_PREFIX)) fs.rmSync(path.join(UPLOADS_DIR, name), { force: true });
  }
  try {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    for (const f of (state.files || []) as SharedFile[]) {
      if (f && typeof f.id === 'string' && typeof f.name === 'string' && fs.existsSync(path.join(UPLOADS_DIR, path.basename(f.name)))) {
        sharedFiles.set(f.id, { ...f, name: path.basename(f.name) });
      }
    }
    if (Array.isArray(state.transfers)) transfers.push(...(state.transfers as TransferRecord[]).slice(0, 300));
    if (state.totals && typeof state.totals === 'object') Object.assign(transferTotals, state.totals);
    if (typeof state.hostDisplayName === 'string') hostDisplayName = cleanName(state.hostDisplayName, '') || null;
  } catch {
    // first start, or the state file is missing or broken
  }
  syncFolder();
}

function safeReaddir(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

/** A file name that is valid on Windows, macOS and Linux and not taken yet. */
function uniqueFileName(original: string): string {
  let name = original.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').replace(/[. ]+$/, '').trim();
  if (!name || name.startsWith('.')) name = `file${name}`;
  const ext = path.extname(name).slice(0, 20);
  let base = name.slice(0, name.length - path.extname(name).length).slice(0, 150) || 'file';
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base)) base = `_${base}`;
  let candidate = base + ext;
  for (let n = 1; fs.existsSync(path.join(UPLOADS_DIR, candidate)) || reservedNames.has(candidate.toLowerCase()); n++) {
    candidate = `${base} (${n})${ext}`;
  }
  reservedNames.add(candidate.toLowerCase());
  return candidate;
}

function mimeFor(name: string): string {
  const mime = (express.static as unknown as { mime?: { lookup?: (p: string) => string } }).mime;
  try {
    return mime?.lookup?.(name) || 'application/octet-stream';
  } catch {
    return 'application/octet-stream';
  }
}

let onFolderChange: ((added: SharedFile[], removedIds: string[]) => void) | null = null;

/** Adds files copied into the shared folder and forgets files deleted from it. */
function syncFolder() {
  const onDisk = new Set(safeReaddir(UPLOADS_DIR));
  const known = new Set(Array.from(sharedFiles.values(), (f) => f.name));
  const removedIds: string[] = [];
  for (const f of sharedFiles.values()) {
    if (!onDisk.has(f.name)) removedIds.push(f.id);
  }
  removedIds.forEach((id) => sharedFiles.delete(id));

  const added: SharedFile[] = [];
  for (const name of onDisk) {
    if (name.startsWith('.') || known.has(name) || reservedNames.has(name.toLowerCase()) || /^desktop\.ini$|^thumbs\.db$/i.test(name)) continue;
    let stat: fs.Stats;
    try {
      stat = fs.statSync(path.join(UPLOADS_DIR, name));
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    const mimeType = mimeFor(name);
    const record: SharedFile = {
      id: crypto.randomUUID(),
      name,
      originalName: name,
      size: stat.size,
      mimeType,
      category: getFileCategory(mimeType, name.toLowerCase()),
      uploadedAt: stat.mtime.toISOString(),
      uploaderId: HOST_ID,
      uploaderName: hostName(),
      uploaderDevice: hostName(),
      uploaderDeviceType: 'pc',
      downloads: 0,
    };
    sharedFiles.set(record.id, record);
    added.push(record);
  }
  if (added.length || removedIds.length) {
    saveStateSoon();
    onFolderChange?.(added, removedIds);
  }
}

function sortedFiles(): SharedFile[] {
  return Array.from(sharedFiles.values()).sort(
    (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
}

async function startServer() {
  loadState();
  const app = express();
  const server = http.createServer(app);

  app.disable('x-powered-by');

  // Security headers on every response
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=()');
    next();
  });

  // DNS-rebinding protection
  app.use((req, res, next) => {
    if (!isAllowedHost(req.headers.host)) {
      return res.status(421).type('text/plain').send('Airfly: unknown host name');
    }
    next();
  });

  // Cross-site request protection for everything that changes data
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    if (!isSameOrigin(req.headers.origin, req.headers.host)) {
      return res.status(403).json({ error: 'Cross-site request blocked' });
    }
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // Configure Multer storage
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    // Written under a hidden temporary name, renamed to the real name when complete
    filename: (_req, _file, cb) => {
      cb(null, `${TEMP_PREFIX}${crypto.randomUUID()}.part`);
    },
  });

  const upload = multer({
    storage,
    limits: {
      fileSize: 2000 * 1024 * 1024, // 2GB limit per file on local transfers
    },
  });

  // REST API Endpoints

  // 1. Get LAN Network Info for Mobile QR Code & Connections
  app.get('/api/network-info', (req, res) => {
    const ips = getLanIps();
    const appUrl = process.env.APP_URL || '';
    res.json({
      hostname: os.hostname(),
      name: hostName(),
      ips,
      port: PORT,
      appUrl,
      version: APP_VERSION,
      desktopApp: IS_DESKTOP_APP,
      isHost: isLoopback(req),
      timestamp: new Date().toISOString(),
    });
  });

  // Real disk space of the folder where shared files are stored
  app.get('/api/storage', async (req, res) => {
    const byCategory: Record<string, { count: number; bytes: number }> = {};
    let sharedBytes = 0;
    for (const f of sharedFiles.values()) {
      byCategory[f.category] ??= { count: 0, bytes: 0 };
      byCategory[f.category].count += 1;
      byCategory[f.category].bytes += f.size;
      sharedBytes += f.size;
    }
    let total = 0;
    let free = 0;
    try {
      const s = await fs.promises.statfs(UPLOADS_DIR);
      total = Number(s.blocks) * Number(s.bsize);
      free = Number(s.bavail) * Number(s.bsize);
    } catch {
      // statfs not supported on this system: only shared sizes are reported
    }
    res.json({
      total,
      free,
      used: total > 0 ? total - free : 0,
      sharedBytes,
      fileCount: sharedFiles.size,
      byCategory,
      // The full path is shown only on the computer running Airfly
      folder: isLoopback(req) ? UPLOADS_DIR : null,
    });
  });

  // Transfer history and totals
  app.get('/api/transfers', (_req, res) => {
    res.json({ transfers: transfers.slice(0, 200), stats: getTransferStats() });
  });

  // Open the shared folder in Explorer / Finder (only on the computer running Airfly)
  app.post('/api/open-folder', (req, res) => {
    if (!isLoopback(req)) return res.status(403).json({ error: 'Not allowed' });
    if (DESKTOP_HOST?.openFolder) {
      DESKTOP_HOST.openFolder(UPLOADS_DIR);
    } else {
      const [cmd, args] =
        process.platform === 'win32' ? ['explorer', [UPLOADS_DIR]] : process.platform === 'darwin' ? ['open', [UPLOADS_DIR]] : ['xdg-open', [UPLOADS_DIR]];
      try {
        spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
      } catch {
        // no file manager available
      }
    }
    res.json({ success: true });
  });

  // Is a newer Airfly available on GitHub? (checked at most every 6 hours)
  app.get('/api/update', async (req, res) => {
    res.json({ current: APP_VERSION, ...(await latestRelease()) });
  });

  // Quit the desktop app (only from the computer running it)
  app.post('/api/shutdown', (req, res) => {
    if (!IS_DESKTOP_APP || !isLoopback(req)) {
      return res.status(403).json({ error: 'Not allowed' });
    }
    res.json({ success: true });
    setTimeout(() => (DESKTOP_HOST ? DESKTOP_HOST.onQuit() : process.exit(0)), 300);
  });

  // 1e. Access PIN management
  app.get('/api/pin', (_req, res) => {
    res.json({ enabled: accessPin !== null });
  });

  app.post('/api/pin/verify', (req, res) => {
    const { pin } = req.body ?? {};
    if (accessPin === null) return res.json({ ok: true });
    const ip = socketIp(req);
    const wait = pinLockSeconds(ip);
    if (wait > 0) return res.json({ ok: false, retryAfter: wait });
    if (pinMatches(pin)) {
      pinFailures.delete(ip);
      return res.json({ ok: true });
    }
    recordPinFailure(ip);
    res.json({ ok: false, retryAfter: pinLockSeconds(ip) || undefined });
  });

  app.post('/api/pin', (req, res) => {
    const { pin, currentPin } = req.body ?? {};
    if (accessPin !== null && !checkPinAttempt(req, res, currentPin)) return;
    if (pin === null) {
      accessPin = null;
    } else if (isValidPin(pin)) {
      accessPin = pin;
    } else {
      return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
    }
    broadcast({ type: 'pin:updated', enabled: accessPin !== null });
    res.json({ success: true, enabled: accessPin !== null });
  });

  // 2. Get list of all shared files
  app.get('/api/files', (_req, res) => {
    res.json(sortedFiles());
  });

  // 3. Upload file(s)
  app.post(
    '/api/upload',
    (req, _res, next) => {
      (req as express.Request & { startedAt?: number }).startedAt = Date.now();
      next();
    },
    upload.array('files', 20),
    (req, res) => {
    const reqFiles = req.files as Express.Multer.File[];
    if (!reqFiles || reqFiles.length === 0) {
      return res.status(400).json({ error: 'No files provided' });
    }

    const uploaderId = cleanName(req.body.uploaderId, 'unknown', 64);
    const uploaderName = cleanName(req.body.uploaderName, 'LAN Device');
    const uploaderDevice = cleanName(req.body.uploaderDevice, uploaderName);
    const uploaderDeviceType = cleanDeviceType(req.body.uploaderDeviceType);

    const newFiles: SharedFile[] = [];

    for (const file of reqFiles) {
      const fileId = crypto.randomUUID();
      // fix UTF-8 file names, drop any folder part and control characters
      const originalName = cleanName(
        path.basename(Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/\\/g, '/')),
        'file',
        200
      );
      const category = getFileCategory(file.mimetype, originalName.toLowerCase());
      const finalName = uniqueFileName(originalName);
      try {
        fs.renameSync(file.path, path.join(UPLOADS_DIR, finalName));
      } finally {
        reservedNames.delete(finalName.toLowerCase());
      }

      const fileRecord: SharedFile = {
        id: fileId,
        name: finalName,
        originalName,
        size: file.size,
        mimeType: file.mimetype,
        category,
        uploadedAt: new Date().toISOString(),
        uploaderId,
        uploaderName,
        uploaderDevice,
        uploaderDeviceType,
        downloads: 0,
      };

      sharedFiles.set(fileId, fileRecord);
      newFiles.push(fileRecord);
    }
    saveStateSoon();

    // Broadcast file addition to all connected devices via WebSocket
    broadcast({
      type: 'files:added',
      files: newFiles,
    });

    const startedAt = (req as express.Request & { startedAt?: number }).startedAt ?? Date.now();
    logTransfer({
      kind: 'upload',
      fileName: newFiles.length === 1 ? newFiles[0].originalName : `${newFiles.length} files`,
      fileCount: newFiles.length,
      bytes: newFiles.reduce((sum, f) => sum + f.size, 0),
      startedAt,
      fromId: uploaderId,
      fromName: uploaderName,
      toId: HOST_ID,
      toName: hostName(),
    });

    res.json({ success: true, files: newFiles });
    }
  );

  // 4. File Download
  app.get('/api/files/:id/download', (req, res) => {
    if (!pinGuard(req, res)) return;
    const fileRecord = sharedFiles.get(req.params.id);
    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found' });
    }

    const filePath = path.join(UPLOADS_DIR, fileRecord.name);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File content missing on disk' });
    }

    const startedAt = Date.now();
    const who = requestDevice(req);
    res.on('finish', () => {
      fileRecord.downloads += 1;
      logTransfer({
        kind: 'download',
        fileName: fileRecord.originalName,
        fileCount: 1,
        bytes: fileRecord.size,
        startedAt,
        fromId: fileRecord.uploaderId,
        fromName: fileRecord.uploaderName,
        toId: who.id,
        toName: who.name,
      });
    });
    res.download(filePath, fileRecord.originalName);
  });

  // 5. Direct File Preview / Streaming (For Photos, Videos, Music)
  app.get('/api/files/:id/preview', (req, res) => {
    if (!pinGuard(req, res)) return;
    const fileRecord = sharedFiles.get(req.params.id);
    if (!fileRecord) {
      return res.status(404).send('File not found');
    }

    const filePath = path.join(UPLOADS_DIR, fileRecord.name);
    if (!fs.existsSync(filePath)) {
      return res.status(404).send('File content missing');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    // Only show harmless types inline. Anything else (HTML, SVG, scripts, ...)
    // is sent as a download so it can never run inside Airfly's page.
    const safeInline = /^(image\/(png|jpe?g|gif|webp|avif|bmp)|video\/[\w.+-]+|audio\/[\w.+-]+|text\/plain)$/i.test(
      fileRecord.mimeType || ''
    );
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox");
    if (!safeInline) {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', contentDisposition('attachment', fileRecord.originalName));
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // Handle range header for video/audio streaming
    const rangeMatch = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
    if (rangeMatch && (rangeMatch[1] || rangeMatch[2]) && (fileRecord.category === 'video' || fileRecord.category === 'audio')) {
      let start: number;
      let end: number;
      if (rangeMatch[1]) {
        start = parseInt(rangeMatch[1], 10);
        end = rangeMatch[2] ? Math.min(parseInt(rangeMatch[2], 10), fileSize - 1) : fileSize - 1;
      } else {
        // Suffix range, e.g. "bytes=-500" means the last 500 bytes
        start = Math.max(fileSize - parseInt(rangeMatch[2], 10), 0);
        end = fileSize - 1;
      }
      if (start >= fileSize || start > end) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        return res.status(416).end();
      }
      const chunksize = end - start + 1;
      const fileStream = fs.createReadStream(filePath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': fileRecord.mimeType,
      });

      fileStream.pipe(res);
    } else {
      res.setHeader('Content-Type', fileRecord.mimeType || 'application/octet-stream');
      res.setHeader('Content-Length', fileSize);
      res.setHeader('Content-Disposition', contentDisposition('inline', fileRecord.originalName));
      fs.createReadStream(filePath).pipe(res);
    }
  });

  // 6. Delete file
  app.delete('/api/files/:id', (req, res) => {
    if (!pinGuard(req, res)) return;
    const fileRecord = sharedFiles.get(req.params.id);
    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found' });
    }

    const filePath = path.join(UPLOADS_DIR, fileRecord.name);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Failed to delete file from disk:', err);
      }
    }

    sharedFiles.delete(req.params.id);
    saveStateSoon();

    broadcast({
      type: 'file:deleted',
      fileId: req.params.id,
    });

    res.json({ success: true });
  });

  // 7. Bulk Zip Download
  // POST /api/zip with {"fileIds": [...]}, or GET /api/zip?ids=a,b,c (a plain
  // link, so download managers such as the Android app's can fetch it)
  const sendZip = (req: express.Request, res: express.Response, fileIds: unknown) => {
    if (!pinGuard(req, res)) return;
    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return res.status(400).json({ error: 'No file IDs provided' });
    }

    const zip = new JSZip();
    const usedNames = new Set<string>();
    let count = 0;
    let zipBytes = 0;

    for (const id of new Set(fileIds.filter((x): x is string => typeof x === 'string'))) {
      const fileRecord = sharedFiles.get(id);
      if (fileRecord) {
        const filePath = path.join(UPLOADS_DIR, fileRecord.name);
        if (fs.existsSync(filePath)) {
          // Avoid overwriting entries when two files share the same name
          const ext = path.extname(fileRecord.originalName);
          const base = fileRecord.originalName.slice(0, fileRecord.originalName.length - ext.length);
          let entryName = fileRecord.originalName;
          for (let n = 1; usedNames.has(entryName); n++) {
            entryName = `${base} (${n})${ext}`;
          }
          usedNames.add(entryName);
          zip.file(entryName, fs.createReadStream(filePath));
          fileRecord.downloads += 1;
          zipBytes += fileRecord.size;
          count++;
        }
      }
    }

    if (count === 0) {
      return res.status(404).json({ error: 'No valid files found to zip' });
    }

    const zipName = `Airfly_Bundle_${Date.now()}.zip`;
    const startedAt = Date.now();
    const who = requestDevice(req);
    res.on('finish', () => {
      logTransfer({
        kind: 'zip',
        fileName: zipName,
        fileCount: count,
        bytes: zipBytes,
        startedAt,
        fromId: HOST_ID,
        fromName: hostName(),
        toId: who.id,
        toName: who.name,
      });
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', contentDisposition('attachment', zipName));
    zip
      .generateNodeStream({ type: 'nodebuffer', streamFiles: true })
      .on('error', (err) => {
        console.error('ZIP generation failed:', err);
        res.destroy(err);
      })
      .pipe(res);
  };

  app.post('/api/zip', (req, res) => {
    sendZip(req, res, (req.body ?? {}).fileIds);
  });

  app.get('/api/zip', (req, res) => {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').filter(Boolean) : [];
    sendZip(req, res, ids);
  });

  // 8. LAN Quick Clipboard Endpoints
  app.get('/api/clipboard', (_req, res) => {
    res.json(clipboardItems);
  });

  app.post('/api/clipboard', (req, res) => {
    const { text, uploaderName, uploaderDeviceType } = req.body ?? {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Invalid text' });
    }
    if (text.length > 50_000) {
      return res.status(413).json({ error: 'Text is too long (max 50,000 characters)' });
    }

    const isUrl = /^https?:\/\/[^\s]+$/i.test(text.trim());
    const isCode = text.includes('\n') || text.includes('{') || text.includes('const ') || text.includes('function');

    const newItem: ClipboardItem = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
      text: text.trim(),
      type: isUrl ? 'url' : isCode ? 'code' : 'text',
      createdAt: new Date().toISOString(),
      uploaderName: cleanName(uploaderName, 'LAN Device'),
      uploaderDeviceType: cleanDeviceType(uploaderDeviceType),
    };

    // Keep max 50 items in memory
    clipboardItems.unshift(newItem);
    if (clipboardItems.length > 50) {
      clipboardItems.pop();
    }

    broadcast({
      type: 'clipboard:added',
      item: newItem,
    });

    res.json({ success: true, item: newItem });
  });

  app.delete('/api/clipboard/:id', (req, res) => {
    const index = clipboardItems.findIndex((item) => item.id === req.params.id);
    if (index !== -1) {
      clipboardItems.splice(index, 1);
      broadcast({
        type: 'clipboard:deleted',
        id: req.params.id,
      });
    }
    res.json({ success: true });
  });

  // WebSocket Server Setup for Real-time LAN Peer Presence and Notifications
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  server.on('upgrade', (request, socket, head) => {
    if (!isAllowedHost(request.headers.host) || !isSameOrigin(request.headers.origin, request.headers.host)) {
      socket.destroy();
      return;
    }
    if (request.url?.startsWith('/ws')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  // Files added to or deleted from the shared folder by hand
  onFolderChange = (added, removedIds) => {
    if (added.length) broadcast({ type: 'files:added', files: added });
    for (const id of removedIds) broadcast({ type: 'file:deleted', fileId: id });
  };
  setInterval(() => {
    try {
      syncFolder();
    } catch (err) {
      console.error('Shared folder check failed:', err);
    }
  }, 10_000).unref();

  /** The computer running Airfly names itself through the app. */
  function rememberHostName(ws: WebSocket, req: { socket: { remoteAddress?: string } }, name: string) {
    if (!isLoopback(req) || !name || name === hostDisplayName) return;
    hostDisplayName = name;
    saveStateSoon();
  }

  function broadcast(data: any, excludeWs?: WebSocket) {
    const payload = JSON.stringify(data);
    for (const device of connectedDevices.values()) {
      if (device.ws.readyState === WebSocket.OPEN && device.ws !== excludeWs) {
        device.ws.send(payload);
      }
    }
  }

  function logTransfer(entry: Omit<TransferRecord, 'id' | 'durationMs' | 'speedBps' | 'at'> & { startedAt: number }) {
    const { startedAt, ...rest } = entry;
    const durationMs = Math.max(1, Date.now() - startedAt);
    const record: TransferRecord = {
      ...rest,
      id: crypto.randomUUID(),
      durationMs,
      speedBps: Math.round(rest.bytes / (durationMs / 1000)),
      at: new Date().toISOString(),
    };
    transfers.unshift(record);
    if (transfers.length > 300) transfers.pop();
    if (record.kind === 'upload') {
      transferTotals.uploads += 1;
      transferTotals.uploadedBytes += record.bytes;
    } else {
      transferTotals.downloads += 1;
      transferTotals.downloadedBytes += record.bytes;
    }
    transferTotals.activeMs += durationMs;
    // Ignore tiny files for the peak, their timing is mostly overhead
    if (record.bytes >= 256 * 1024) {
      transferTotals.peakSpeedBps = Math.max(transferTotals.peakSpeedBps, record.speedBps);
    }
    saveStateSoon();
    broadcast({ type: 'transfer:logged', transfer: record, stats: getTransferStats() });
  }

  /** The device making a request, from `?device=` / `x-airfly-device`. */
  function requestDevice(req: express.Request): { id: string; name: string } {
    const id = req.get('x-airfly-device') || (typeof req.query.device === 'string' ? req.query.device : '');
    const device = id ? connectedDevices.get(id) : undefined;
    if (device) return { id: device.id, name: device.name };
    return { id: id || 'unknown', name: isLoopback(req) ? hostName() : `Device at ${socketIp(req)}` };
  }

  function getDeviceList() {
    return Array.from(connectedDevices.values()).map((d) => ({
      id: d.id,
      name: d.name,
      deviceType: d.deviceType,
      os: d.os,
      ip: d.ip,
      joinedAt: d.joinedAt,
    }));
  }

  wss.on('connection', (ws, req) => {
    let deviceId = '';
    const clientIp = socketIp(req) || '127.0.0.1';

    ws.on('message', (messageRaw) => {
      try {
        const msg = JSON.parse(messageRaw.toString());

        switch (msg.type) {
          case 'device:join': {
            const joining = msg.device ?? {};
            deviceId = cleanName(joining.id, `dev-${Date.now()}`, 64);
            const deviceRecord: ConnectedDevice = {
              id: deviceId,
              name: cleanName(joining.name, 'Unknown Device'),
              deviceType: cleanDeviceType(joining.deviceType),
              os: cleanName(joining.os, 'Unknown OS', 20),
              ip: clientIp,
              joinedAt: new Date().toISOString(),
              ws,
            };

            connectedDevices.set(deviceId, deviceRecord);
            rememberHostName(ws, req, deviceRecord.name);

            // Send initial state to newly connected client
            ws.send(
              JSON.stringify({
                type: 'init:state',
                devices: getDeviceList(),
                files: sortedFiles(),
                clipboard: clipboardItems,
                pinEnabled: accessPin !== null,
                transfers: transfers.slice(0, 200),
                transferStats: getTransferStats(),
              })
            );

            // Broadcast updated device list to everyone
            broadcast({
              type: 'devices:updated',
              devices: getDeviceList(),
            });
            break;
          }

          case 'device:update-profile': {
            if (deviceId && connectedDevices.has(deviceId)) {
              const d = connectedDevices.get(deviceId)!;
              d.name = cleanName(msg.name, d.name);
              rememberHostName(ws, req, d.name);
              d.deviceType = msg.deviceType ? cleanDeviceType(msg.deviceType) : d.deviceType;
              broadcast({
                type: 'devices:updated',
                devices: getDeviceList(),
              });
            }
            break;
          }

          case 'direct:send-notification': {
            // Send targeted notification or file transfer prompt to specific target device
            const target = connectedDevices.get(msg.targetDeviceId);
            if (target && target.ws.readyState === WebSocket.OPEN) {
              target.ws.send(
                JSON.stringify({
                  type: 'direct:incoming-transfer',
                  fromDevice: connectedDevices.get(deviceId)
                    ? {
                        id: deviceId,
                        name: connectedDevices.get(deviceId)!.name,
                        deviceType: connectedDevices.get(deviceId)!.deviceType,
                      }
                    : null,
                  fileName: msg.fileName,
                  fileSize: msg.fileSize,
                  fileType: msg.fileType,
                })
              );
            }
            break;
          }

          case 'webrtc:signal': {
            // Relay WebRTC signaling messages for direct browser-to-browser P2P file transfers
            const target = connectedDevices.get(msg.targetDeviceId);
            if (target && target.ws.readyState === WebSocket.OPEN) {
              target.ws.send(
                JSON.stringify({
                  type: 'webrtc:signal',
                  fromDeviceId: deviceId,
                  signal: msg.signal,
                })
              );
            }
            break;
          }

          case 'ping': {
            ws.send(JSON.stringify({ type: 'pong' }));
            break;
          }
        }
      } catch (e) {
        console.error('Error handling WS message:', e);
      }
    });

    ws.on('close', () => {
      // Only remove the record if it still belongs to this socket (the same
      // device may have reconnected on a new socket in the meantime).
      if (deviceId && connectedDevices.get(deviceId)?.ws === ws) {
        connectedDevices.delete(deviceId);
        broadcast({
          type: 'devices:updated',
          devices: getDeviceList(),
        });
      }
    });
  });

  // Serve the embedded app (desktop build), Vite (development) or dist (production)
  if (EMBEDDED_ASSETS) {
    const mimeTypes: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json',
      '.webmanifest': 'application/manifest+json',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.ico': 'image/x-icon',
      '.woff2': 'font/woff2',
    };
    const sendAsset = (res: express.Response, urlPath: string) => {
      const filePath = EMBEDDED_ASSETS[urlPath];
      res.setHeader('Content-Type', mimeTypes[path.extname(urlPath)] || 'application/octet-stream');
      if (urlPath.startsWith('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      res.send(fs.readFileSync(filePath));
    };
    app.get('*', (req, res) => {
      if (EMBEDDED_ASSETS[req.path]) return sendAsset(res, req.path);
      if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
      sendAsset(res, '/index.html');
    });
  } else if (process.env.NODE_ENV !== 'production' && !DESKTOP_HOST) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = DESKTOP_HOST ? DESKTOP_HOST.distDir : path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // The desktop app moves to the next free port if the preferred one is taken
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && IS_DESKTOP_APP && PORT < PREFERRED_PORT + 20) {
      PORT += 1;
      server.listen(PORT, '0.0.0.0');
      return;
    }
    console.error(err);
    if (DESKTOP_HOST) DESKTOP_HOST.onError(err);
    else process.exit(1);
  });

  server.on('listening', () => {
    if (DESKTOP_HOST) {
      DESKTOP_HOST.onReady(PORT);
      return;
    }
    if (!IS_DESKTOP_APP) {
      console.log(`Airfly server running on http://0.0.0.0:${PORT}`);
      return;
    }
    const lanUrls = getLanIps().map((ip) => `http://${ip}:${PORT}`);
    console.log('');
    console.log('  Airfly is running!');
    console.log('');
    console.log(`  On this computer:   http://localhost:${PORT}`);
    for (const url of lanUrls) {
      console.log(`  On other devices:   ${url}`);
    }
    console.log('');
    console.log(`  Shared files are saved in: ${UPLOADS_DIR}`);
    console.log('  Close the Airfly window (or use the Quit button) to stop Airfly.');
    console.log('');
    openAppWindow(`http://localhost:${PORT}`, true);
  });

  // Only one Airfly per computer: if one is already running, just show it
  if (EMBEDDED_ASSETS) {
    const runningPort = await findRunningAirfly();
    if (runningPort) {
      openAppWindow(`http://localhost:${runningPort}`, false);
      setTimeout(() => process.exit(0), 2000);
      return;
    }
  }

  server.listen(PORT, '0.0.0.0');
}

const RELEASES_URL = 'https://github.com/mdsabithossainsami/Airfly/releases/latest';
let releaseCache: { at: number; latest: string | null } = { at: 0, latest: null };

/** Newest released version, from GitHub (needs internet; null when offline). */
async function latestRelease(): Promise<{ latest: string | null; available: boolean; url: string }> {
  if (Date.now() - releaseCache.at > 6 * 3600_000) {
    try {
      const res = await fetch('https://api.github.com/repos/mdsabithossainsami/Airfly/releases/latest', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Airfly' },
        signal: AbortSignal.timeout(5000),
      });
      const data = (await res.json()) as { tag_name?: string };
      releaseCache = { at: Date.now(), latest: data.tag_name ? data.tag_name.replace(/^v/, '') : null };
    } catch {
      releaseCache = { at: Date.now() - 5.5 * 3600_000, latest: releaseCache.latest }; // retry in 30 minutes
    }
  }
  const latest = releaseCache.latest;
  return { latest, available: Boolean(latest && isNewer(latest, APP_VERSION)), url: RELEASES_URL };
}

function isNewer(a: string, b: string): boolean {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  }
  return false;
}

/** Port of an Airfly that already runs on this computer, if any. */
async function findRunningAirfly(): Promise<number | null> {
  for (let port = PREFERRED_PORT; port < PREFERRED_PORT + 5; port++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/network-info`, { signal: AbortSignal.timeout(700) });
      const info = (await res.json()) as { desktopApp?: boolean };
      if (info.desktopApp) return port;
    } catch {
      // nothing on this port
    }
  }
  return null;
}

/** Finds Edge or Chrome, which can show Airfly in its own app window. */
function findAppBrowser(): string | null {
  const candidates: string[] = [];
  if (process.platform === 'win32') {
    const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean) as string[];
    for (const root of roots) {
      candidates.push(path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
      candidates.push(path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      candidates.push(path.join(root, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Chromium.app/Contents/MacOS/Chromium'
    );
  } else {
    for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']) {
      const found = spawnSync('which', [name], { encoding: 'utf8' });
      if (found.status === 0 && found.stdout.trim()) candidates.push(found.stdout.trim());
    }
  }
  return candidates.find((c) => fs.existsSync(c)) ?? null;
}

/**
 * Opens Airfly in its own window (no address bar or tabs). When `quitOnClose`
 * is set, closing that window also stops Airfly.
 */
function openAppWindow(url: string, quitOnClose: boolean) {
  if (process.env.AIRFLY_NO_BROWSER === '1') return;
  const browser = findAppBrowser();
  if (!browser) {
    openBrowser(url);
    return;
  }
  const profileDir = path.join(
    process.platform === 'win32' ? process.env.LOCALAPPDATA || os.homedir() : path.join(os.homedir(), '.config'),
    'Airfly',
    'window'
  );
  const startedAt = Date.now();
  const child = spawn(
    browser,
    [
      `--app=${url}`,
      `--user-data-dir=${profileDir}`,
      '--window-size=1280,860',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-features=Translate',
    ],
    { stdio: 'ignore' }
  );
  child.on('error', () => openBrowser(url));
  child.on('exit', () => {
    // A quick exit means the window was handed to an already open browser
    // process, so the window is still there: keep running in that case.
    if (quitOnClose && Date.now() - startedAt > 5000) process.exit(0);
  });
}

function openBrowser(url: string) {
  const [cmd, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch {
    // No browser available; the URL is printed in the console anyway.
  }
}

startServer();
