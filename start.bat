@echo off
setlocal
title BoardPrep
cd /d "%~dp0"

rem ==================================================================================
rem  BoardPrep launcher and one-time setup. Double-click it. It is the only file you need.
rem
rem    First run:  checks Node.js, installs every package, creates the two key files, builds, starts.
rem    Later runs: installs only what changed (fast), builds, starts.
rem
rem    start.bat        builds the real site, then runs it. Smooth and fast.
rem    start.bat dev    developer mode. It reloads on every save but is slower.
rem
rem  It starts two servers: the website at http://localhost:3000 and the API at http://localhost:4000.
rem  After the first run, fill in frontend\.env.local and backend\.env.local (each file explains its keys).
rem ==================================================================================

rem ---- 1. Node.js 20 or newer
where node >nul 2>nul
if errorlevel 1 goto nonode
for /f %%v in ('node -p "process.versions.node.split('.')[0]"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 20 goto oldnode
goto setup

:nonode
echo Node.js is not installed.
echo Install the LTS version from https://nodejs.org and run this file again.
pause
exit /b 1

:oldnode
echo Node.js 20 or newer is needed. You have version %NODEMAJOR%.
echo Install the LTS version from https://nodejs.org and run this file again.
pause
exit /b 1

rem ---- 2. Install the packages of every part (frontend, backend, database tools).
rem         When nothing changed this takes a few seconds, so it is safe to run every time.
:setup
for %%D in (frontend backend database) do call :install %%D
if errorlevel 1 goto installfailed
goto envfiles

:install
if not exist "%~dp0%1\package.json" exit /b 0
echo Installing packages for %1 ...
pushd "%~dp0%1"
call npm install --no-audit --no-fund
set RESULT=%errorlevel%
popd
exit /b %RESULT%

:installfailed
echo Package install failed. Check your internet connection and run this file again.
pause
exit /b 1

rem ---- 3. First run: create the two key files from their examples, so you only have to fill in the values.
:envfiles
set NEWENV=
if not exist "frontend\.env.local" (
  copy "frontend\.env.example" "frontend\.env.local" >nul
  set NEWENV=1
)
if not exist "backend\.env.local" (
  copy "backend\.env.example" "backend\.env.local" >nul
  set NEWENV=1
)
if defined NEWENV (
  echo.
  echo  Created frontend\.env.local and backend\.env.local. Open them and fill in your keys.
  echo  Without them the site starts, but sign-in will say it is not connected.
  echo.
)

rem ---- 3b. Auto-restore mock branch files if needed and patch TS2677 in mockService.ts
node "%~dp0database\fix-types.mjs"

rem ---- 4. Local admin shortcut: typing 009 in the email box opens the admin screens (only on your own computer).
set NEXT_PUBLIC_DEV_LOGIN=1

rem ---- 5. Build both parts (skipped for "start.bat dev")
if /i "%~1"=="dev" goto findport
echo Building the API. This takes a few seconds.
pushd "%~dp0backend"
call npm run build
set RESULT=%errorlevel%
popd
if not "%RESULT%"=="0" goto buildfailed
echo Building the site. This takes about a minute.
pushd "%~dp0frontend"
call npm run build
set RESULT=%errorlevel%
popd
if not "%RESULT%"=="0" goto buildfailed
goto findport

:buildfailed
echo The build failed. Read the message above, or try: start.bat dev
pause
exit /b 1

rem ---- 6. Pick a free port for the website: 3000, or the next free one up to 3010. The API always uses 4000.
:findport
set PORT=3000
:nextport
netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul
if errorlevel 1 goto portfree
set /a PORT+=1
if %PORT% GTR 3010 goto noport
goto nextport

:noport
echo No free port between 3000 and 3010. Close another app and run this file again.
pause
exit /b 1

:portfree
netstat -ano | findstr /R /C:":4000 .*LISTENING" >nul
if not errorlevel 1 goto apiport
set BACKEND_URL=http://localhost:4000

rem ---- 7. Start the API in its own window, then the website here
if /i "%~1"=="dev" (
  start "BoardPrep API" /min cmd /c "cd /d "%~dp0backend" && npm run dev"
) else (
  start "BoardPrep API" /min cmd /c "cd /d "%~dp0backend" && npm run start"
)
echo.
echo  BoardPrep is starting at http://localhost:%PORT%   (press Ctrl+C to stop)
echo  The API runs in a second, minimised window called BoardPrep API. Close it when you stop.
echo  Sign in with your school email. Tip: type 009 in the email box for the local admin screens.
echo.

rem ---- 8. Open the browser once the website is really answering
if defined BOARDPREP_NO_BROWSER goto run
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',%PORT%)).Close(); Start-Process 'http://localhost:%PORT%'; break } catch { Start-Sleep 1 } }"

:run
cd /d "%~dp0frontend"
if /i "%~1"=="dev" (
  call npm run dev -- -p %PORT%
) else (
  call npm run start -- -p %PORT%
)
pause
exit /b 0

:apiport
echo Port 4000 is already in use, and the API needs it. Close the other app, or an old BoardPrep API window, and run this again.
pause
exit /b 1
