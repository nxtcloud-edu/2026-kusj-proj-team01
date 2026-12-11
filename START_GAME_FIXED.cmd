@echo off
cd /d "%~dp0"
node --version >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Check PATH and reopen the terminal.
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)"
if errorlevel 1 (
  echo Node.js 18 or later is required.
  pause
  exit /b 1
)
node scripts\serve.mjs --open
if errorlevel 1 pause
