@echo off
setlocal
title Explainable AI Platform - Installer

set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"

echo ================================================================================
echo   Explainable AI Platform: Initializing Automated Setup...
echo ================================================================================
echo.

rem Automatically unblock all project files to prevent Windows Mark-of-the-Web blocks
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -Path '%PROJECT_DIR%' -Recurse | Unblock-File -ErrorAction SilentlyContinue" 2>nul

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PROJECT_DIR%\scripts\install.ps1"
if errorlevel 1 (
    echo.
    echo ================================================================================
    echo   [ERROR] Installation encountered an error.
    echo   Please inspect 'logs\install.log' for diagnostic details.
    echo ================================================================================
    echo.
    if exist "%PROJECT_DIR%\logs\install.log" (
        echo --- [INSTALL LOG RECENT OUTPUT] ---
        powershell.exe -NoProfile -Command "Get-Content -Path '%PROJECT_DIR%\logs\install.log' -Tail 20" 2>nul
        echo -----------------------------------
        echo.
    )
    pause
    exit /b 1
)

echo.
echo ================================================================================
echo   Setup finished successfully!
echo   You can now launch the platform by double-clicking 'start.bat'.
echo ================================================================================
echo.
pause
exit /b 0
