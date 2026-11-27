@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
    echo Node.js was not found. The Git dashboard needs Node.js.
    pause
    exit /b 1
)
powershell.exe -NoProfile -NonInteractive -Command "Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'git-dashboard/server.mjs --open' -WorkingDirectory (Get-Location).Path -WindowStyle Hidden"
if errorlevel 1 pause
