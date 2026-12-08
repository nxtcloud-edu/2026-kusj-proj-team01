@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or later is required. Please install Node.js and run again.
  pause
  exit /b 1
)
node scripts\serve.mjs --open
if errorlevel 1 pause
