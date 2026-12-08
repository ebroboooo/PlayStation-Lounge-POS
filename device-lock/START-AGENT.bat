@echo off
title LoungeLink - Device Lock Agent
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed on this PC.
  echo Install it once from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
node agent.cjs --config agent-config.json
pause
