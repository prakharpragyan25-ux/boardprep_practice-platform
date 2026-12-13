@echo off
setlocal enableextensions enabledelayedexpansion
title BoardPrep Deployer
rem =====================================================================================
rem  BoardPrep Deployer - double-click to start.
rem  Not the same as start.bat in the project folder (that one is for the demo login).
rem
rem  First run: sets everything up, makes the first deploy, then keeps watching GitHub.
rem  Later runs: just keeps watching. Leave this window open (or see the PDF to run it at startup).
rem
rem  Change these two lines only if you need to:
rem    ROOT    = the folder where the deployer keeps its own copy of the code and data
rem    BRANCH  = blank means "same branch as the folder this file is in". Use main for the real site.
rem =====================================================================================
set "ROOT=C:\boardprep"
set "BRANCH="

set "HERE=%~dp0"
set "CFG=%ROOT%\deployer.config.json"
set "DEP=%ROOT%\repo\deployer"

echo.
echo === 1. Checking the tools
where node >nul 2>nul || ( echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this again. & pause & exit /b 1 )
where git  >nul 2>nul || ( echo Git is not installed. Install it from https://git-scm.com and run this again. & pause & exit /b 1 )
docker info >nul 2>nul || ( echo Docker is not running. Open Docker Desktop, wait until it says "Engine running", then run this again. & pause & exit /b 1 )
echo OK: Node.js, Git and Docker are ready.
tasklist /fi "imagename eq cloudflared.exe" 2>nul | find /i "cloudflared.exe" >nul
if errorlevel 1 ( echo NOTE: cloudflared is not running. The deployer works without it, but the public link will be down. ) else ( echo OK: cloudflared is running. )

echo.
echo === 2. Getting the deployer's own copy of the code
if not defined BRANCH ( for /f "delims=" %%b in ('git -C "%HERE%.." rev-parse --abbrev-ref HEAD') do set "BRANCH=%%b" )
if not exist "%ROOT%\repo\.git" (
  for /f "delims=" %%u in ('git -C "%HERE%.." remote get-url origin') do set "REPO_URL=%%u"
  if not defined REPO_URL ( echo Could not find the GitHub address of this project. & pause & exit /b 1 )
  echo Downloading branch !BRANCH! from !REPO_URL!
  if not exist "%ROOT%" mkdir "%ROOT%"
  git clone -b "!BRANCH!" "!REPO_URL!" "%ROOT%\repo" || ( echo Download failed. Check your internet and GitHub sign-in. & pause & exit /b 1 )
) else (
  echo Already downloaded: %ROOT%\repo
)
if not exist "%DEP%\deployer.mjs" (
  echo The deployer is not on branch %BRANCH% on GitHub yet.
  echo Push it first ^(git push^), then run this file again.
  pause & exit /b 1
)

echo.
echo === 3. The secret settings file (.env)
if not exist "%ROOT%\.env" (
  if exist "%HERE%..\.env" (
    copy "%HERE%..\.env" "%ROOT%\.env" >nul
    echo Copied your project's .env to %ROOT%\.env
  ) else (
    echo No .env found. Opening an example. Fill in your keys, save it as %ROOT%\.env and run this again.
    if not exist "%ROOT%" mkdir "%ROOT%"
    copy "%ROOT%\repo\.env.example" "%ROOT%\.env" >nul
    notepad "%ROOT%\.env"
    pause & exit /b 1
  )
)
findstr /b /i /c:"BOARDPREP_DEMO_LOGIN=1" "%ROOT%\.env" >nul && (
  echo STOP: %ROOT%\.env contains BOARDPREP_DEMO_LOGIN=1. That opens a demo admin login to the whole internet.
  echo Delete that line, save, and run this again.
  pause & exit /b 1
)

echo.
echo === 4. Deployer settings
node "%DEP%\init-config.mjs" "%ROOT%" "%BRANCH%" || ( pause & exit /b 1 )

echo.
echo === 5. Checking the setup
node "%DEP%\deployer.mjs" check --config "%CFG%" || ( echo Fix the lines marked FIX above, then run this again. & pause & exit /b 1 )

findstr /c:"boardprep-smoke.test" "%CFG%" >nul
if errorlevel 1 (
  echo.
  echo === 6. Test accounts ^(one time^)
  echo The deployer signs in as a test teacher and a test student to test their features.
  echo This creates those two accounts in your Supabase ^(named "Deploy smoke ..."^). Do not delete them later.
  set /p ANS=Create them now? Type Y and press Enter, or just Enter to skip:
  if /i "!ANS!"=="Y" ( node "%DEP%\deployer.mjs" setup-smoke-users --config "%CFG%" || ( pause & exit /b 1 ) )
)

if not exist "%ROOT%\deployer-data\state.json" (
  echo.
  echo === 7. First deploy ^(the first build can take 5 to 15 minutes^)
  node "%DEP%\deployer.mjs" deploy --config "%CFG%"
)

echo.
echo === Watching GitHub for new code on %BRANCH%. Leave this window open. Press Ctrl+C to stop.
:again
node "%DEP%\deployer.mjs" run --config "%CFG%"
echo The deployer stopped or restarted itself. Starting again in 10 seconds...
timeout /t 10 /nobreak >nul
goto again
