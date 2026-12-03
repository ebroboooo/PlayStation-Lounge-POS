@echo off
title POS Server
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
pause
