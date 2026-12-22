@echo off
rem Installs Airfly for the current user (no admin rights needed).
rem Extract the whole zip first, then double-click this file.
if not exist "%~dp0app\Airfly.exe" (
  echo Please extract the whole zip file first, then run Install-Airfly.bat again.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
if errorlevel 1 pause
