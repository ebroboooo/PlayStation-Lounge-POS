@echo off
title LoungeLink - Bridge (POS PC)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed on this PC.
  echo Install it once from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
node bridge.cjs --config bridge-config.json
pause
