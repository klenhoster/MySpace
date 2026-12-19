@echo off
title MySpace - build Windows installer
cd /d "%~dp0"
echo ============================================
echo   MySpace - create the Windows .exe files
echo ============================================
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed. Please install the LTS version from https://nodejs.org
  echo then double-click this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies - this takes a few minutes the first time...
  call npm install
  if errorlevel 1 ( echo. & echo npm install failed. See the message above. & pause & exit /b 1 )
)
echo Building MySpace and packaging it...
call npm run dist
if errorlevel 1 ( echo. & echo Build failed. See the message above. & pause & exit /b 1 )
echo.
echo ============================================
echo   DONE! Your files are in the "release" folder:
echo     MySpace-Setup-1.0.0.exe          (installer)
echo     MySpace-Portable-1.0.0.exe       (no install needed)
echo ============================================
start "" "%~dp0release"
pause
