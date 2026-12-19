@echo off
title MySpace - first run
cd /d "%~dp0"
echo ============================================
echo   MySpace - run the app (no installer)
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
echo Building and starting MySpace...
call npm start
if errorlevel 1 ( echo. & echo Something failed. See the message above. & pause & exit /b 1 )
