<#
  Installs the deployer on Windows as a task that starts when the PC starts (no sign-in needed)
  and is restarted if it stops. Run once in an ADMINISTRATOR PowerShell:

    powershell -ExecutionPolicy Bypass -File .\install-windows.ps1 -Config C:\boardprep\deployer.config.json

  Needs Node.js 20+, Git and Docker Desktop (Docker Desktop must start when the PC starts).
#>
param([Parameter(Mandatory = $true)][string]$Config)

$ErrorActionPreference = 'Stop'
if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Open PowerShell with "Run as administrator" and try again.'
}
if (-not (Test-Path $Config)) { throw "Config file not found: $Config" }
$node = (Get-Command node -ErrorAction Stop).Source
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg = (Resolve-Path $Config).Path

# A tiny loop so that a stop (or the deployer updating itself) always starts it again.
$loop = Join-Path $here 'run-deployer.cmd'
@"
@echo off
:again
"$node" "$here\deployer.mjs" run --config "$cfg"
timeout /t 10 /nobreak >nul
goto again
"@ | Set-Content -Path $loop -Encoding ASCII

$action = New-ScheduledTaskAction -Execute $loop -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType S4U -RunLevel Highest
Register-ScheduledTask -TaskName 'BoardPrep Deployer' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName 'BoardPrep Deployer'

Write-Host "Installed and started: task 'BoardPrep Deployer'." -ForegroundColor Green
Write-Host "Status:  node `"$here\deployer.mjs`" status --config `"$cfg`""
