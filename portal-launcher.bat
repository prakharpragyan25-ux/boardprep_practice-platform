@echo off
setlocal enabledelayedexpansion

rem Shared launcher for student.bat and teacher.bat.
rem Usage: portal-launcher.bat student   |   portal-launcher.bat teacher

set "PORTAL=%~1"
if /i "%PORTAL%"=="student" (
    set "LABEL=Student"
) else if /i "%PORTAL%"=="teacher" (
    set "LABEL=Teacher"
) else (
    echo Usage: portal-launcher.bat student ^| teacher
    pause
    exit /b 1
)

title BoardPrep - %LABEL% portal
cd /d "%~dp0"
set "ROOT=%~dp0"

rem ---- 1. Node.js 20 or newer
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is not installed.
    echo Install the LTS version from https://nodejs.org and run this file again.
    pause
    exit /b 1
)
for /f %%v in ('node -p "process.versions.node.split('.')[0]"') do set "NODEMAJOR=%%v"
if %NODEMAJOR% LSS 20 (
    echo Node.js 20 or newer is needed. You have version %NODEMAJOR%.
    echo Install the LTS version from https://nodejs.org and run this file again.
    pause
    exit /b 1
)

rem ---- 2. If BoardPrep is already running, just open the right sign-in page
call :find_running
if defined RUNNING_PORT (
    echo BoardPrep is already running on port %RUNNING_PORT%.
    start "" "http://localhost:%RUNNING_PORT%/%PORTAL%/login"
    exit /b 0
)

rem ---- 2b. Create the key files on the first run (they stay empty until you fill them in)
if not exist "%ROOT%frontend\.env.local" if exist "%ROOT%frontend\.env.example" copy /y "%ROOT%frontend\.env.example" "%ROOT%frontend\.env.local" >nul
if not exist "%ROOT%backend\.env.local" if exist "%ROOT%backend\.env.example" copy /y "%ROOT%backend\.env.example" "%ROOT%backend\.env.local" >nul

rem ---- 3. Install packages the first time
if not exist "%ROOT%frontend\node_modules" (
    echo Installing website packages. This takes a few minutes the first time...
    pushd "%ROOT%frontend"
    call npm install
    if errorlevel 1 (
        popd
        echo Could not install the website packages. Check your internet connection and try again.
        pause
        exit /b 1
    )
    popd
)
if not exist "%ROOT%backend\node_modules" (
    echo Installing API packages. This takes a few minutes the first time...
    pushd "%ROOT%backend"
    call npm install
    if errorlevel 1 (
        popd
        echo Could not install the API packages. Check your internet connection and try again.
        pause
        exit /b 1
    )
    popd
)

rem ---- 4. The API always uses port 4000
netstat -ano | findstr /R /C:":4000 .*LISTENING" >nul
if errorlevel 1 (
    echo Starting the API...
    start "BoardPrep API" /min cmd /c "cd /d "%ROOT%backend" && npm run dev"
) else (
    echo API already running on port 4000.
)

rem ---- 5. Pick a free website port: 3000 to 3010
set "PORT=3000"
:nextport
netstat -ano | findstr /R /C:":!PORT! .*LISTENING" >nul
if errorlevel 1 goto portfree
set /a PORT+=1
if !PORT! GTR 3010 (
    echo No free port found between 3000 and 3010. Close another app and try again.
    pause
    exit /b 1
)
goto nextport

:portfree
rem ---- 6. Announce, open the browser when ready, then run the website here
echo.
echo ==============================================================
echo   BoardPrep  -  %LABEL% sign in
echo.
echo   Sign in page : http://localhost:!PORT!/%PORTAL%/login
echo   Demo sign in : type 009 in the email box, then press Send code
echo   API server   : http://localhost:4000
echo.
echo   Keep this window open. Press Ctrl+C to stop the website.
echo ==============================================================
echo.

start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 120;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',!PORT!)).Close(); Start-Process 'http://localhost:!PORT!/%PORTAL%/login'; break } catch { Start-Sleep 1 } }"

set "NEXT_PUBLIC_DEV_LOGIN=1"
cd /d "%ROOT%frontend"
call npm run dev -- -p !PORT!

pause
exit /b 0

rem ---------------------------------------------------------------- helpers
:find_running
rem Looks for a BoardPrep website already listening on 3000-3010.
set "RUNNING_PORT="
for /l %%P in (3000,1,3010) do (
    if not defined RUNNING_PORT (
        netstat -ano | findstr /R /C:":%%P .*LISTENING" >nul
        if not errorlevel 1 (
            powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 'http://127.0.0.1:%%P/student/login'; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; exit 1" >nul 2>nul
            if not errorlevel 1 set "RUNNING_PORT=%%P"
        )
    )
)
exit /b 0
