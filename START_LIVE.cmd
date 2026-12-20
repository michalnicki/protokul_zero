@echo off
setlocal
cd /d "%~dp0"
if exist "..\tools\node\node.exe" set "PATH=%~dp0..\tools\node;%PATH%"
if exist "runtime\node.exe" set "PATH=%~dp0runtime;%PATH%"
node -e "require('node:sqlite'); require('leaflet/package.json'); require('ws')" >nul 2>nul || goto :runtime
if not exist "server-data\places_trojmiasto.json" goto :data
node scripts\start_live.mjs %*
exit /b %errorlevel%
:runtime
echo Wymagany Node.js 22.16 lub nowszy oraz lokalne zaleznosci leaflet i ws.
pause
exit /b 1
:data
echo Brak lokalnych danych M04 w server-data.
pause
exit /b 1
