@echo off
REM School Management System - one-click demo (Windows)
REM Starts the demo API (Node.js, no install needed) and opens the app.
cd /d "%~dp0demo-api"
start "School API" cmd /k "node server.js"
timeout /t 2 /nobreak >nul
cd /d "%~dp0frontend"
start "School App" cmd /k "python -m http.server 8000"
timeout /t 2 /nobreak >nul
start http://localhost:8000
echo.
echo School Management System is running:
echo   App: http://localhost:8000
echo   API: http://localhost:5000/api
echo Click any demo account on the login screen to sign in.
pause
