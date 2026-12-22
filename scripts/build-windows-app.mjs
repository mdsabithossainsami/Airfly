// Builds the Airfly desktop app for Windows. Airfly runs in its own window,
// without a browser or console window.
//
//   npm run build:windows
//
// Output in release/:
//   Airfly-windows-x64.zip         the app (app/Airfly.exe) with Install-Airfly.bat
//                                  and install.ps1 (used by the one-line installer)
//   Airfly-Setup-windows-x64.exe   a normal installer (only when built on Windows)
//
// Works on Windows, and also on Linux/macOS (the app icon and file details are
// then added with resedit instead of Windows-only tools).
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const version = pkg.version;
const electronVersion = JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version;
const appDir = path.join(root, 'build', 'windows-app');
const icon = path.join(root, 'scripts', 'windows', 'airfly.ico');

// 1. The web app
const vite = await import('vite');
await vite.build({ logLevel: 'warn' });

// 2. The app folder: Electron main process, bundled server, web app and icon
fs.rmSync(appDir, { recursive: true, force: true });
fs.mkdirSync(appDir, { recursive: true });
require('esbuild').buildSync({
  entryPoints: ['server.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  minify: true,
  external: ['vite', 'electron', 'bufferutil', 'utf-8-validate'],
  define: { 'process.env.AIRFLY_VERSION': JSON.stringify(version) },
  outfile: path.join(appDir, 'server.cjs'),
  logLevel: 'warning',
});
fs.copyFileSync(path.join('electron', 'main.cjs'), path.join(appDir, 'main.cjs'));
fs.copyFileSync(icon, path.join(appDir, 'icon.ico'));
fs.cpSync('dist', path.join(appDir, 'dist'), {
  recursive: true,
  filter: (src) => !path.basename(src).startsWith('server.cjs'),
});
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  JSON.stringify(
    {
      name: 'airfly',
      productName: 'Airfly',
      version,
      description: 'Airfly - fast offline file sharing over Wi-Fi',
      author: 'Airfly',
      main: 'main.cjs',
    },
    null,
    2
  )
);

// 3. Package and build the installer
const builder = require('electron-builder');
const onWindows = process.platform === 'win32';

await builder.build({
  projectDir: appDir,
  targets: builder.Platform.WINDOWS.createTarget(onWindows ? ['nsis', 'dir'] : ['dir'], builder.Arch.x64),
  config: {
    appId: 'app.airfly.desktop',
    productName: 'Airfly',
    copyright: 'Airfly',
    electronVersion,
    npmRebuild: false,
    nodeGypRebuild: false,
    asar: true,
    compression: 'normal',
    directories: { output: path.join(root, 'release', 'windows-app'), buildResources: appDir },
    files: ['**/*'],
    win: {
      icon: path.join(appDir, 'icon.ico'),
      executableName: 'Airfly',
      artifactName: 'Airfly-Setup-windows-x64.${ext}',
      // Windows tools set the icon on Windows; elsewhere afterPack does it
      signAndEditExecutable: onWindows,
    },
    nsis: {
      oneClick: true,
      perMachine: false,
      allowElevation: false,
      runAfterFinish: true,
      createDesktopShortcut: 'always',
      createStartMenuShortcut: true,
      shortcutName: 'Airfly',
      uninstallDisplayName: 'Airfly',
      installerIcon: path.join(appDir, 'icon.ico'),
      uninstallerIcon: path.join(appDir, 'icon.ico'),
      deleteAppDataOnUninstall: true,
    },
    afterPack: onWindows
      ? undefined
      : async (context) => {
          const exe = path.join(context.appOutDir, 'Airfly.exe');
          await setExeIconAndDetails(exe);
        },
  },
});

// 4. The zip: app/ folder plus the installers
const outDir = path.join(root, 'release', 'windows-app');
const stage = path.join(outDir, 'zip');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
fs.cpSync(path.join(outDir, 'win-unpacked'), path.join(stage, 'app'), { recursive: true });
fs.copyFileSync(path.join('scripts', 'windows', 'Install-Airfly.bat'), path.join(stage, 'Install-Airfly.bat'));
fs.copyFileSync(path.join('scripts', 'windows', 'install.ps1'), path.join(stage, 'install.ps1'));
const zipFile = path.join(root, 'release', 'Airfly-windows-x64.zip');
fs.rmSync(zipFile, { force: true });
if (onWindows) {
  execFileSync('tar.exe', ['-a', '-c', '-f', zipFile, 'app', 'Install-Airfly.bat', 'install.ps1'], { cwd: stage, stdio: 'inherit' });
} else {
  execFileSync('zip', ['-q', '-r', '-9', zipFile, 'app', 'Install-Airfly.bat', 'install.ps1'], { cwd: stage, stdio: 'inherit' });
}
console.log('Done: release/Airfly-windows-x64.zip');

if (onWindows) {
  fs.copyFileSync(path.join(outDir, 'Airfly-Setup-windows-x64.exe'), path.join(root, 'release', 'Airfly-Setup-windows-x64.exe'));
  console.log('Done: release/Airfly-Setup-windows-x64.exe');
}

/** Sets the app icon and file details of Airfly.exe (used when not building on Windows). */
async function setExeIconAndDetails(exePath) {
  const ResEdit = await import('resedit');
  const { NtExecutable, NtExecutableResource, Resource, Data } = ResEdit.default ?? ResEdit;
  const exe = NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = NtExecutableResource.from(exe);

  const iconFile = Data.IconFile.from(fs.readFileSync(icon));
  const groups = Resource.IconGroupEntry.fromEntries(res.entries);
  const iconId = groups.length > 0 ? groups[0].id : 1;
  const lang = groups.length > 0 ? groups[0].lang : 1033;
  Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    iconId,
    lang,
    iconFile.icons.map((item) => item.data)
  );

  const [info] = Resource.VersionInfo.fromEntries(res.entries);
  if (info) {
    const [major, minor, patch] = version.split('.').map((n) => Number(n) || 0);
    info.setFileVersion(major, minor, patch, 0);
    info.setProductVersion(major, minor, patch, 0);
    const langs = info.getAllLanguagesForStringValues();
    for (const l of langs) {
      info.setStringValues(l, {
        FileDescription: 'Airfly',
        ProductName: 'Airfly',
        CompanyName: 'Airfly',
        LegalCopyright: 'Airfly',
        OriginalFilename: 'Airfly.exe',
        InternalName: 'Airfly',
        FileVersion: version,
        ProductVersion: version,
      });
    }
    info.outputToResourceEntries(res.entries);
  }

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
}
