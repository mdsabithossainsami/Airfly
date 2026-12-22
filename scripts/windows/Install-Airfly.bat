@echo off
setlocal
title Airfly Installer

rem Installs Airfly for the current user (no admin rights needed):
rem copies the app to %LOCALAPPDATA%\Airfly and creates Desktop and Start Menu shortcuts.

set "SRC=%~dp0Airfly-windows-x64.exe"
set "DEST=%LOCALAPPDATA%\Airfly"

if not exist "%SRC%" (
  echo Airfly-windows-x64.exe was not found next to this installer.
  echo Please extract the whole zip file first, then run Install-Airfly.bat again.
  pause
  exit /b 1
)

echo Installing Airfly to %DEST% ...
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%SRC%" "%DEST%\Airfly.exe" >nul
if exist "%~dp0airfly.ico" copy /Y "%~dp0airfly.ico" "%DEST%\airfly.ico" >nul
if errorlevel 1 (
  echo Could not copy the app. If Airfly is running, close it and try again.
  pause
  exit /b 1
)

rem Remove the "downloaded from the internet" mark so Windows does not block it
powershell -NoProfile -ExecutionPolicy Bypass -Command "Unblock-File -Path '%DEST%\Airfly.exe'" >nul 2>&1

rem Create shortcuts on the Desktop and in the Start Menu
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$s = New-Object -ComObject WScript.Shell;" ^
  "foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {" ^
  "  $l = $s.CreateShortcut((Join-Path $dir 'Airfly.lnk'));" ^
  "  $l.TargetPath = '%DEST%\Airfly.exe';" ^
  "  $l.WorkingDirectory = '%DEST%';" ^
  "  if (Test-Path '%DEST%\airfly.ico') { $l.IconLocation = '%DEST%\airfly.ico,0' };" ^
  "  $l.Description = 'Airfly - fast offline file sharing';" ^
  "  $l.Save() }"

rem Uninstaller
> "%DEST%\Uninstall-Airfly.bat" (
  echo @echo off
  echo taskkill /IM Airfly.exe /F ^>nul 2^>^&1
  echo del "%%USERPROFILE%%\Desktop\Airfly.lnk" ^>nul 2^>^&1
  echo del "%%APPDATA%%\Microsoft\Windows\Start Menu\Programs\Airfly.lnk" ^>nul 2^>^&1
  echo echo Airfly was removed. Your shared files stay in "%%USERPROFILE%%\Airfly Shared".
  echo pause
  echo rmdir /S /Q "%DEST%"
)

echo.
echo Airfly is installed!
echo  - Start it from the "Airfly" icon on your Desktop or in the Start Menu.
echo  - When Windows Firewall asks, allow access on Private networks.
echo  - To uninstall, run "%DEST%\Uninstall-Airfly.bat".
echo.
choice /C YN /M "Start Airfly now"
if errorlevel 2 exit /b 0
start "" "%DEST%\Airfly.exe"
