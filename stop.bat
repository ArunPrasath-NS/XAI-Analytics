@echo off
setlocal EnableDelayedExpansion
title Explainable AI Platform - Shutdown

:: Determine directory dynamically
set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PROJECT_DIR%\scripts\stop.ps1"
exit /b %ERRORLEVEL%
