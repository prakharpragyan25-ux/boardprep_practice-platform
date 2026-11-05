@echo off
setlocal
title BoardPrep
set "ROOT=%~dp0"

rem ==================================================================================
rem  BoardPrep launcher. The only Windows file you need: double-click it.
rem
rem    start.bat        sets up the database, builds the real site once, then runs it. Smooth and fast.
rem    start.bat dev    runs the developer version. It reloads on every save but is slower.
rem
rem  Needs frontend\.env.local with your Supabase address and public key (see .env.example in this folder).
rem  Without it, sign-in tells you the app is not connected to its database.
rem ==================================================================================

rem ---- 1. Is Node.js installed, and recent enough?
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

rem ---- 1b. Database: run the .mjs scripts in database\ (needs DATABASE_URL in .env at the project root).
rem          Set SKIP_DB=1 to skip this step.
if defined SKIP_DB goto afterdb
pushd "%ROOT%database"
if not exist node_modules (
  echo Installing database packages...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Database package install failed. Check your internet connection and run this file again.
    popd
    pause
    exit /b 1
  )
)
for %%S in (migrate policies seed) do (
  echo [database] node %%S.mjs
  node %%S.mjs
  if errorlevel 2 (
    echo [database] No DATABASE_URL, so the database step is skipped. Starting the app anyway.
    goto dbdone
  )
  if errorlevel 1 (
    echo [database] %%S.mjs failed. Fix the error above, or set SKIP_DB=1 to skip the database step.
    popd
    pause
    exit /b 1
  )
)
:dbdone
popd
:afterdb
cd /d "%ROOT%frontend"

rem ---- 2. First run only: download the packages the app needs (a few minutes)
if not exist node_modules (
  echo Installing packages. This takes a few minutes the first time.
  call npm install
  if errorlevel 1 (
    echo Package install failed. Check your internet connection and run this file again.
    pause
    exit /b 1
  )
)

rem ---- 3. Local admin shortcut: typing 001 in the email or school number box opens the admin screens.
set NEXT_PUBLIC_DEV_LOGIN=1

rem ---- 4. Build the real site (skipped for "start.bat dev")
if /i not "%~1"=="dev" (
  echo Building the site. This takes about a minute.
  call npm run build
  if errorlevel 1 (
    echo The build failed. Read the message above, or try: start.bat dev
    pause
    exit /b 1
  )
)

rem ---- 5. Pick a free port: 3000, or the next free one up to 3010
set PORT=3000
:findport
netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul
if errorlevel 1 goto portfree
set /a PORT+=1
if %PORT% GTR 3010 goto noport
goto findport

:noport
echo No free port between 3000 and 3010. Close another app and run this file again.
pause
exit /b 1

:portfree
echo.
echo  BoardPrep is starting at http://localhost:%PORT%   (press Ctrl+C to stop)
if exist ".env.local" (
  echo  Connected to Supabase. Sign in with your school email and school number.
) else (
  echo  Not connected: add frontend\.env.local with your Supabase address and key. See .env.example.
)
echo  Tip: type 001 in the email or school number box to open the admin screens.
echo.

rem ---- 6. Open the browser once the server is really answering
if defined BOARDPREP_NO_BROWSER goto run
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 60;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',%PORT%)).Close(); Start-Process 'http://localhost:%PORT%'; break } catch { Start-Sleep 1 } }"

rem ---- 7. Run the app
:run
if /i "%~1"=="dev" (
  call npm run dev -- -p %PORT%
) else (
  call npm run start -- -p %PORT%
)
pause
