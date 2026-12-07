@echo off
title WorkBuddy Bridge
cd /d "%~dp0"

echo ============================================
echo   WorkBuddy Bridge - first run installs deps
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found.
  echo Install LTS from https://nodejs.org ^(22 or higher^), then run this file again.
  pause
  exit /b 1
)

echo Node version:
node --version
echo.

if not exist "node_modules" (
  echo First run: installing dependencies, please wait...
  call npm install
  if errorlevel 1 (
    echo [ERROR] Dependency install failed. Send the error above to the maintainer.
    pause
    exit /b 1
  )
)

echo Starting bridge and web console...
echo Browser opens at http://127.0.0.1:8792
echo Keep this window open. Closing it stops the service.
echo.
node bin/cli.mjs ui
pause
