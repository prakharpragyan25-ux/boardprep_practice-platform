@echo off
setlocal
title BoardPrep
cd /d "%~dp0frontend"

echo [1/2] Running database migrations...
node database/migrate.mjs
if %ERRORLEVEL% NEQ 0 (
    echo Migration failed! Stopping startup.
    pause
    exit /b %ERRORLEVEL%
)

echo [2/2] Starting frontend and backend...
cd frontend && npm run dev

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

for /f %%v in ('node -p "process.versions.node.split('.')[0]"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 20 (
  echo Node.js 20 or newer is needed. You have version %NODEMAJOR%.
  echo Install the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages. This takes a few minutes the first time.
  call npm install
  if errorlevel 1 (
    echo Package install failed. Check your internet connection and run this file again.
    pause
    exit /b 1
  )
)

echo Starting BoardPrep at http://localhost:3000 . Press Ctrl+C to stop.
start "" cmd /c "timeout /t 8 /nobreak >nul & start http://localhost:3000"
call npm run dev
pause