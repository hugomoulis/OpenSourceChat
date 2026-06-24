@echo off
title OpenSourceChat Server
echo.
echo   Starting OpenSourceChat...
echo.

:: Check if Node.js is installed
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo   [ERROR] Node.js is not installed!
    echo   Download it at: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Install dependencies if needed
if not exist node_modules (
    echo   [SETUP] Installing dependencies...
    call npm install
    echo.
)

:: Start the server
node launcher.js
pause
