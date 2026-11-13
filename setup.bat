@echo off
setlocal enabledelayedexpansion
title BoardPrep Setup
set "ROOT=%~dp0"
cd /d "%ROOT%"

rem ==================================================================================
rem  BoardPrep Setup - setup.bat
rem  1. Uses only the root directory .env file
rem  2. Downloads node_modules for webapp\ and database\
rem  3. Runs db-setup.bat to apply database migrations, policies, and seeds
rem ==================================================================================

rem ---- 1. Node.js 20 or newer check
where node >nul 2>nul
if errorlevel 1 (
    echo [setup] Node.js is not installed.
    echo Install the LTS version from https://nodejs.org and run this file again.
    pause
    exit /b 1
)

for /f %%v in ('node -p "process.versions.node.split('.')[0]"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 20 (
    echo [setup] Node.js 20 or newer is needed. You have version %NODEMAJOR%.
    echo Install the LTS version from https://nodejs.org and run this file again.
    pause
    exit /b 1
)

rem ---- 2. Check root directory .env
if not exist "%ROOT%.env" (
    if exist "%ROOT%.env.example" (
        copy /y "%ROOT%.env.example" "%ROOT%.env" >nul
        echo [setup] Created .env from .env.example. Fill in your keys in .env.
    )
)

if exist "%ROOT%.env" (
    echo [setup] Using root directory .env.
) else (
    echo [setup] Warning: .env is missing in the root directory. Sign-in and API calls will fail.
)

rem ---- 3. Download node_modules for webapp and database
echo [setup] Downloading node_modules for webapp\...
pushd "%ROOT%webapp"
call npm install
if errorlevel 1 (
    echo [setup] Error: Could not install webapp packages.
    popd
    pause
    exit /b 1
)
popd

echo [setup] Downloading node_modules for database\...
pushd "%ROOT%database"
call npm install --no-audit --no-fund
if errorlevel 1 (
    echo [setup] Error: Could not install database packages.
    popd
    pause
    exit /b 1
)
popd

rem ---- 4. Run db-setup.bat
echo [setup] Running db-setup.bat...
set "BOARDPREP_NO_PAUSE=1"
call "%ROOT%db-setup.bat"

echo [setup] Setup finished successfully.
exit /b 0
