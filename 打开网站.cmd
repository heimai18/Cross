@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
    echo Please install Node.js 22.13 or newer to open the archive.
    pause
    exit /b 1
)
if not defined ARCHIVE_PORT set "ARCHIVE_PORT=4196"
node.exe "%~dp0open-cross.mjs"
if errorlevel 1 (
    pause
    exit /b 1
)
start "" "http://127.0.0.1:%ARCHIVE_PORT%/"
