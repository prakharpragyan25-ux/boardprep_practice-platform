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

rem ---- 2. If node_modules are not downloaded yet, run setup.bat
if not exist "%ROOT%webapp\node_modules" (
    echo [BoardPrep] node_modules not found. Running setup.bat...
    call "%ROOT%setup.bat"
    if errorlevel 1 (
        echo Setup failed. Fix the error above and try again.
        pause
        exit /b 1
    )
)

rem ---- 3. Environment check: strictly use root directory .env
if not exist "%ROOT%.env" (
    if exist "%ROOT%.env.example" (
        copy /y "%ROOT%.env.example" "%ROOT%.env" >nul
        echo [BoardPrep] Warning: .env was missing. Created .env from .env.example — fill in your keys.
    ) else (
        echo [BoardPrep] Warning: .env is missing in the root directory. Copy .env.example to .env and fill in your keys.
    )
)

if exist "%ROOT%.env" (
    echo [BoardPrep] Using root directory .env.
    for /f "usebackq tokens=1,* delims==" %%A in ("%ROOT%.env") do (
        set "LINE_KEY=%%A"
        if not "!LINE_KEY!"=="" if not "!LINE_KEY:~0,1!"=="#" (
            set "LINE_VAL=%%B"
            set "%%A=!LINE_VAL!"
        )
    )
    if not defined NEXT_PUBLIC_SUPABASE_URL if defined SUPABASE_URL set "NEXT_PUBLIC_SUPABASE_URL=!SUPABASE_URL!"
    if not defined SUPABASE_URL if defined NEXT_PUBLIC_SUPABASE_URL set "SUPABASE_URL=!NEXT_PUBLIC_SUPABASE_URL!"
)

rem ---- 4. Build step - skipped if run as: start.bat dev
rem Local demo shortcut (009). Server-only, checked at run time. Not baked into the build.
set BOARDPREP_DEMO_LOGIN=1
set NEXT_PUBLIC_DEV_LOGIN=1
echo [BoardPrep] Demo login (009) is ENABLED for this run. Do not expose this server to the internet.

if /i "%~1"=="dev" (
    echo Starting in DEV mode...
    goto findport
)

echo Building BoardPrep...
pushd "%ROOT%webapp"
call npm run build
if errorlevel 1 (
    echo [BoardPrep] Build failed or cache corrupted. Clearing cache and retrying...
    if exist .next rd /s /q .next
    call npm run build
)
if errorlevel 1 (
    echo Build failed. Try running: start.bat dev
    popd
    pause
    exit /b 1
)
popd

rem ---- 5. Port allocation 3000-3010
:findport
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
echo.
echo ==============================================================
echo  BoardPrep starting at: http://localhost:!PORT!
echo  Press Ctrl+C in this window to stop the server.
echo ==============================================================
echo.

rem ---- 6. Open browser when site is ready
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',!PORT!)).Close(); Start-Process 'http://localhost:!PORT!'; break } catch { Start-Sleep 1 } }"

rem ---- 7. Run Unified Next.js Server
cd /d "%ROOT%webapp"
if /i "%~1"=="dev" (
    call npm run dev -- -p !PORT!
) else (
    call npm run start -- -p !PORT!
)

pause
exit /b 0
