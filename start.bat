@echo off
setlocal enabledelayedexpansion
title BoardPrep
set "ROOT=%~dp0"
cd /d "%ROOT%"

rem ---- 1. Node.js 20 or newer check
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

rem ---- 1b. Create the key files on the first run (they stay empty until you fill them in)
if not exist "%ROOT%frontend\.env.local" if exist "%ROOT%frontend\.env.example" copy /y "%ROOT%frontend\.env.example" "%ROOT%frontend\.env.local" >nul
if not exist "%ROOT%backend\.env.local" if exist "%ROOT%backend\.env.example" copy /y "%ROOT%backend\.env.example" "%ROOT%backend\.env.local" >nul

rem ---- 2. Install dependencies for frontend and backend if missing
echo Checking dependencies...
if not exist "%ROOT%frontend\node_modules" (
    echo [Frontend] Installing packages...
    pushd "%ROOT%frontend"
    call npm install
    popd
)

if not exist "%ROOT%backend\node_modules" (
    echo [Backend] Installing packages...
    pushd "%ROOT%backend"
    call npm install
    popd
)

rem ---- 3. Build step (skipped if run as: start.bat dev)
set NEXT_PUBLIC_DEV_LOGIN=1
set BACKEND_URL=http://localhost:4000

if /i "%~1"=="dev" (
    echo Starting in DEV mode...
    goto findport
)

echo Building the API...
pushd "%ROOT%backend"
call npm run build
if errorlevel 1 (
    echo [Backend] Build failed or cache corrupted. Clearing cache and retrying...
    if exist .next rd /s /q .next
    call npm run build
)
if errorlevel 1 (
    echo Backend build failed. Try running: start.bat dev
    popd
    pause
    exit /b 1
)
popd

echo Building the Frontend site...
pushd "%ROOT%frontend"
call npm run build
if errorlevel 1 (
    echo [Frontend] Build failed or Turbopack cache corrupted. Clearing cache and retrying...
    if exist .next rd /s /q .next
    call npm run build
)
if errorlevel 1 (
    echo Frontend build failed. Try running: start.bat dev
    popd
    pause
    exit /b 1
)
popd

rem ---- 4. Port allocation (Frontend: 3000-3010, Backend: 4000)
:findport
netstat -ano | findstr /R /C:":4000 .*LISTENING" >nul
if not errorlevel 1 (
    echo Port 4000 is already in use by another process.
    echo Close the existing API process or close port 4000 and try again.
    pause
    exit /b 1
)

set PORT=3000
:nextport
netstat -ano | findstr /R /C:":!PORT! .*LISTENING" >nul
if errorlevel 1 goto portfree
set /a PORT+=1
if !PORT! GTR 3010 (
    echo No free port found between 3000 and 3010.
    pause
    exit /b 1
)
goto nextport

:portfree
rem ---- 5. Launch Backend in background window
if /i "%~1"=="dev" (
    start "BoardPrep API" /min cmd /c "cd /d """%ROOT%backend""" && npm run dev"
) else (
    start "BoardPrep API" /min cmd /c "cd /d """%ROOT%backend""" && npm run start"
)

echo.
echo ==============================================================
echo  BoardPrep starting at: http://localhost:!PORT!
echo  Backend API running at: http://localhost:4000
echo  Press Ctrl+C in this window to stop the frontend.
echo ==============================================================
echo.

rem ---- 6. Open browser when site is ready
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',!PORT!)).Close(); Start-Process 'http://localhost:!PORT!'; break } catch { Start-Sleep 1 } }"

rem ---- 7. Run Frontend
cd /d "%ROOT%frontend"
if /i "%~1"=="dev" (
    call npm run dev -- -p !PORT!
) else (
    call npm run start -- -p !PORT!
)

pause
exit /b 0
