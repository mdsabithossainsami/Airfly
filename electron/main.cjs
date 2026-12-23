// Airfly desktop app for Windows.
//
// Runs the Airfly server inside the app (so phones and other computers on the
// same Wi-Fi can still connect) and shows Airfly in its own window: no
// browser, no address bar and no console window.
//
// Built by scripts/build-windows-app.mjs; the server is bundled into server.cjs.
const { app, BrowserWindow, Menu, dialog, shell, session } = require('electron');
const path = require('path');

const APP_ID = 'app.airfly.desktop';
let mainWindow = null;
let serverPort = null;
let quitting = false;

app.setAppUserModelId(APP_ID);

// Only one Airfly per computer: starting it again just shows the open window
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(start);
}

function appUrl() {
  return `http://127.0.0.1:${serverPort}/`;
}

function isAirflyUrl(url) {
  return serverPort !== null && url.startsWith(`http://127.0.0.1:${serverPort}/`);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    title: 'Airfly',
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#020617',
    show: false,
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Links to other websites open in the normal browser, never inside Airfly
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAirflyUrl(url)) return { action: 'allow' };
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAirflyUrl(url)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  // Keyboard shortcuts that people expect from an app
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    if (key === 'f5' || ((input.control || input.meta) && key === 'r')) {
      mainWindow.webContents.reload();
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('render-process-gone', () => {
    if (!quitting) mainWindow.webContents.loadURL(appUrl());
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(appUrl());
}

function start() {
  Menu.setApplicationMenu(null);

  // Downloads from the app window go straight to the Downloads folder
  session.defaultSession.on('will-download', (_event, item) => {
    const downloads = app.getPath('downloads');
    let target = path.join(downloads, item.getFilename());
    const parsed = path.parse(target);
    let n = 1;
    while (require('fs').existsSync(target)) {
      target = path.join(parsed.dir, `${parsed.name} (${n++})${parsed.ext}`);
    }
    item.setSavePath(target);
    item.once('done', (_e, state) => {
      if (state === 'completed' && mainWindow) shell.showItemInFolder(target);
    });
  });

  // Camera access for "Camera & Clipboard"; everything else is refused
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = ['media', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen'];
    callback(isAirflyUrl(webContents.getURL()) && allowed.includes(permission));
  });

  process.env.NODE_ENV = 'production';
  globalThis.__AIRFLY_HOST__ = {
    distDir: path.join(__dirname, 'dist'),
    onReady(port) {
      serverPort = port;
      if (!mainWindow) createWindow();
    },
    onQuit() {
      quitting = true;
      app.quit();
    },
    openFolder(dir) {
      shell.openPath(dir);
    },
    onError(err) {
      dialog.showErrorBox('Airfly could not start', String((err && err.message) || err));
      app.exit(1);
    },
  };

  try {
    require('./server.cjs');
  } catch (err) {
    dialog.showErrorBox('Airfly could not start', String((err && err.stack) || err));
    app.exit(1);
  }
}

// Closing the window stops Airfly
app.on('window-all-closed', () => {
  quitting = true;
  app.quit();
});
