# Airfly installer for Windows.
#
# Run this in PowerShell (no admin rights needed):
#   irm https://raw.githubusercontent.com/mdsabithossainsami/Airfly/main/scripts/windows/install.ps1 | iex
#
# It downloads the latest Airfly from GitHub Releases, installs it for the
# current user in %LOCALAPPDATA%\Airfly, adds Desktop and Start Menu shortcuts
# and an entry in Settings > Apps, then starts Airfly.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$repo = 'mdsabithossainsami/Airfly'
$installDir = Join-Path $env:LOCALAPPDATA 'Airfly'
$exePath = Join-Path $installDir 'Airfly.exe'
$iconPath = Join-Path $installDir 'airfly.ico'
$zipUrl = "https://github.com/$repo/releases/latest/download/Airfly-windows-x64.zip"
$iconUrl = "https://raw.githubusercontent.com/$repo/main/scripts/windows/airfly.ico"

Write-Host ''
Write-Host '  Installing Airfly...' -ForegroundColor Cyan

[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$tempDir = Join-Path $env:TEMP ('airfly-install-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tempDir | Out-Null
try {
    $zipFile = Join-Path $tempDir 'Airfly.zip'
    Write-Host '  Downloading the latest version...'
    Invoke-WebRequest -Uri $zipUrl -OutFile $zipFile -UseBasicParsing
    Expand-Archive -Path $zipFile -DestinationPath $tempDir -Force
    $downloadedExe = Get-ChildItem -Path $tempDir -Filter 'Airfly*.exe' -Recurse | Select-Object -First 1
    if (-not $downloadedExe) { throw 'Airfly.exe was not found in the download.' }

    # Stop a running Airfly so it can be replaced
    Get-Process -Name 'Airfly' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500

    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    Copy-Item -Path $downloadedExe.FullName -Destination $exePath -Force
    $bundledIcon = Get-ChildItem -Path $tempDir -Filter 'airfly.ico' -Recurse | Select-Object -First 1
    if ($bundledIcon) {
        Copy-Item -Path $bundledIcon.FullName -Destination $iconPath -Force
    } else {
        try { Invoke-WebRequest -Uri $iconUrl -OutFile $iconPath -UseBasicParsing } catch { $iconPath = $exePath }
    }
    Unblock-File -Path $exePath -ErrorAction SilentlyContinue
} finally {
    Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue
}

# Shortcuts on the Desktop and in the Start Menu
$shell = New-Object -ComObject WScript.Shell
foreach ($folder in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    $shortcut = $shell.CreateShortcut((Join-Path $folder 'Airfly.lnk'))
    $shortcut.TargetPath = $exePath
    $shortcut.WorkingDirectory = $installDir
    $shortcut.IconLocation = "$iconPath,0"
    $shortcut.Description = 'Airfly - fast offline file sharing over Wi-Fi'
    $shortcut.Save()
}

# Uninstaller and an entry in Settings > Apps
$uninstallScript = Join-Path $installDir 'uninstall.ps1'
@'
Get-Process -Name 'Airfly' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Airfly.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'Airfly.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Airfly' -Recurse -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
Remove-Item (Join-Path $env:LOCALAPPDATA 'Airfly') -Recurse -Force -ErrorAction SilentlyContinue
Write-Host 'Airfly was removed. Your shared files stay in the "Airfly Shared" folder in your user folder.'
'@ | Set-Content -Path $uninstallScript -Encoding UTF8

$version = (Get-Item $exePath).VersionInfo.ProductVersion
if (-not $version) { $version = 'latest' }
$regPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Airfly'
New-Item -Path $regPath -Force | Out-Null
Set-ItemProperty -Path $regPath -Name 'DisplayName' -Value 'Airfly'
Set-ItemProperty -Path $regPath -Name 'DisplayVersion' -Value $version
Set-ItemProperty -Path $regPath -Name 'Publisher' -Value 'Airfly'
Set-ItemProperty -Path $regPath -Name 'DisplayIcon' -Value $iconPath
Set-ItemProperty -Path $regPath -Name 'InstallLocation' -Value $installDir
Set-ItemProperty -Path $regPath -Name 'UninstallString' -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$uninstallScript`""
Set-ItemProperty -Path $regPath -Name 'NoModify' -Value 1 -Type DWord
Set-ItemProperty -Path $regPath -Name 'NoRepair' -Value 1 -Type DWord

Write-Host ''
Write-Host '  Airfly is installed!' -ForegroundColor Green
Write-Host '  Open it any time from the Airfly icon on your Desktop or in the Start Menu.'
Write-Host '  When Windows Firewall asks, allow Airfly on Private networks so phones can connect.'
Write-Host ''
Start-Process -FilePath $exePath -WorkingDirectory $installDir
