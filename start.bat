@echo off
setlocal
title BoardPrep
cd /d "%~dp0frontend"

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

rem Use port 3000, or the next free port up to 3010.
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
echo Starting BoardPrep at http://localhost:%PORT% . Press Ctrl+C to stop.
echo Sign in with any email. Use an email with "teacher" in it for the teacher view.
if defined BOARDPREP_NO_BROWSER goto run
rem Open the browser once the server is really answering.
start "" /min powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 60;$i++){ try { (New-Object Net.Sockets.TcpClient('127.0.0.1',%PORT%)).Close(); Start-Process 'http://localhost:%PORT%'; break } catch { Start-Sleep 1 } }"
:run
echo If it says another server is already running, open the address it shows.
call npm run dev -- -p %PORT%
pause