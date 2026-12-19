@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto :runtime
node -e "if (+process.versions.node.split('.')[0] < 22) process.exit(1)" || goto :runtime
if not exist "server-data\08" (
 echo Brak prywatnego katalogu server-data z pakietu M04.
 pause
 exit /b 1
)
if not exist "node_modules\leaflet\dist\leaflet.js" goto :install
if exist "node_modules\ws\index.js" goto :launch
:install
(
 call npm install --omit=dev --ignore-scripts --no-audit --no-fund || goto :fail
)
:launch
if not defined PORT set "PORT=18790"
echo Otworz w przegladarce http://127.0.0.1:%PORT%/
node backend\m04\server.mjs
if errorlevel 1 goto :fail
exit /b 0
:runtime
echo Wymagany jest Node.js 22.
:fail
pause
exit /b 1
