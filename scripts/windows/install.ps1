# Airfly installer for Windows (no admin rights needed).
#
# One line in PowerShell installs or updates Airfly from GitHub:
#   irm https://raw.githubusercontent.com/mdsabithossainsami/Airfly/main/scripts/windows/install.ps1 | iex
#
# Install-Airfly.bat in the downloaded zip runs this same script, which then
# installs the app that is next to it instead of downloading it.
#
# Airfly is installed for the current user in %LOCALAPPDATA%\Programs\Airfly,
# with Desktop and Start Menu shortcuts and an entry in Settings > Apps.

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$repo = 'mdsabithossainsami/Airfly'
$zipUrl = "https://github.com/$repo/releases/latest/download/Airfly-windows-x64.zip"
$installDir = Join-Path $env:LOCALAPPDATA 'Programs\Airfly'
$exePath = Join-Path $installDir 'Airfly.exe'
$oldInstallDir = Join-Path $env:LOCALAPPDATA 'Airfly'

Write-Host ''
Write-Host '  Installing Airfly...' -ForegroundColor Cyan

# The app files: next to this script (zip), or downloaded from GitHub
$tempDir = $null
$sourceDir = $null
if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot 'app\Airfly.exe'))) {
    $sourceDir = Join-Path $PSScriptRoot 'app'
} else {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $tempDir = Join-Path $env:TEMP ('airfly-install-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $tempDir | Out-Null
    $zipFile = Join-Path $tempDir 'Airfly.zip'
    Write-Host '  Downloading the latest version (about 120 MB)...'
    Invoke-WebRequest -Uri $zipUrl -OutFile $zipFile -UseBasicParsing
    Write-Host '  Unpacking...'
    Expand-Archive -Path $zipFile -DestinationPath $tempDir -Force
    $found = Get-ChildItem -Path $tempDir -Filter 'Airfly.exe' -Recurse | Select-Object -First 1
    if (-not $found) { throw 'Airfly.exe was not found in the download.' }
    $sourceDir = $found.DirectoryName
}

try {
    # Close a running Airfly so it can be replaced
    Get-Process -Name 'Airfly', 'Airfly-windows-x64' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    for ($try = 1; (Test-Path $installDir) -and $try -le 10; $try++) {
        Start-Sleep -Milliseconds 700
        Remove-Item -Path $installDir -Recurse -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path $installDir) { throw "Could not replace $installDir. Close Airfly and try again." }
    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    Copy-Item -Path (Join-Path $sourceDir '*') -Destination $installDir -Recurse -Force
    # Files from the internet are marked; remove the mark so Windows does not block Airfly
    Get-ChildItem -Path $installDir -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
} finally {
    if ($tempDir) { Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue }
}

# Remove Airfly 1.0/1.1 (installed in %LOCALAPPDATA%\Airfly)
if (Test-Path (Join-Path $oldInstallDir 'Airfly.exe')) {
    Remove-Item -Path $oldInstallDir -Recurse -Force -ErrorAction SilentlyContinue
}

# Shortcuts on the Desktop and in the Start Menu
$shell = New-Object -ComObject WScript.Shell
foreach ($folder in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    $shortcut = $shell.CreateShortcut((Join-Path $folder 'Airfly.lnk'))
    $shortcut.TargetPath = $exePath
    $shortcut.WorkingDirectory = $installDir
    $shortcut.IconLocation = "$exePath,0"
    $shortcut.Description = 'Airfly - fast offline file sharing over Wi-Fi'
    $shortcut.Save()
}

# Uninstaller and an entry in Settings > Apps
$uninstallScript = Join-Path $env:LOCALAPPDATA 'Programs\Airfly-uninstall.ps1'
@'
Get-Process -Name 'Airfly' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 800
Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Airfly.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'Airfly.lnk') -Force -ErrorAction SilentlyContinue
Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Airfly' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $env:LOCALAPPDATA 'Programs\Airfly') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $env:APPDATA 'Airfly') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $PSCommandPath -Force -ErrorAction SilentlyContinue
Write-Host 'Airfly was removed. Your shared files stay in the "Airfly Shared" folder in your user folder.'
'@ | Set-Content -Path $uninstallScript -Encoding UTF8

$version = (Get-Item $exePath).VersionInfo.ProductVersion
if (-not $version) { $version = 'latest' }
$regPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Airfly'
New-Item -Path $regPath -Force | Out-Null
Set-ItemProperty -Path $regPath -Name 'DisplayName' -Value 'Airfly'
Set-ItemProperty -Path $regPath -Name 'DisplayVersion' -Value $version
Set-ItemProperty -Path $regPath -Name 'Publisher' -Value 'Airfly'
Set-ItemProperty -Path $regPath -Name 'DisplayIcon' -Value "$exePath,0"
Set-ItemProperty -Path $regPath -Name 'InstallLocation' -Value $installDir
Set-ItemProperty -Path $regPath -Name 'UninstallString' -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$uninstallScript`""
Set-ItemProperty -Path $regPath -Name 'NoModify' -Value 1 -Type DWord
Set-ItemProperty -Path $regPath -Name 'NoRepair' -Value 1 -Type DWord

Write-Host ''
Write-Host "  Airfly $version is installed!" -ForegroundColor Green
Write-Host '  Open it any time from the Airfly icon on your Desktop or in the Start Menu.'
Write-Host '  When Windows Firewall asks, allow Airfly on Private networks so phones can connect.'
Write-Host ''
Start-Process -FilePath $exePath -WorkingDirectory $installDir
