@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
    echo Please install Node.js 22.13 or newer to open the archive.
    pause
    exit /b 1
)
start "Mystery Archive" /min node.exe archive-server.mjs
timeout /t 1 /nobreak >nul
start "" http://127.0.0.1:4196/
