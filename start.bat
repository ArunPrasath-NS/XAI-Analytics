@echo off
setlocal enabledelayedexpansion
title Explainable AI Platform - Launcher

set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"

cd /d "%PROJECT_DIR%"

echo ================================================================================
echo   Explainable AI Platform: Launching Application Services...
echo ================================================================================
echo.

rem 1. Automatically unblock all project files
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -Path '%PROJECT_DIR%' -Recurse | Unblock-File -ErrorAction SilentlyContinue" 2>nul

set "VENV_DIR=%PROJECT_DIR%\backend\.venv"
set "VENV_PY=%VENV_DIR%\Scripts\python.exe"

rem 2. Verify Python Virtual Environment & uvicorn
set "NEED_BACKEND_INSTALL=0"
if not exist "%VENV_PY%" (
    echo [INFO] Virtual environment not found. Preparing automated setup...
    set "NEED_BACKEND_INSTALL=1"
) else (
    "%VENV_PY%" -c "import uvicorn, fastapi" >nul 2>&1
    if !errorlevel! neq 0 (
        echo [WARN] Virtual environment is missing 'uvicorn' or core packages.
        set "NEED_BACKEND_INSTALL=1"
    )
)

if "!NEED_BACKEND_INSTALL!"=="1" (
    echo.
    echo ================================================================================
    echo   [AUTOMATED SETUP] Installing required backend dependencies: uvicorn, fastapi
    echo   Please make sure your laptop is connected to the internet.
    echo ================================================================================
    echo.

    if not exist "!VENV_PY!" (
        rem Detect system Python
        set "SYS_PY="
        python --version >nul 2>&1 && set "SYS_PY=python"
        if "!SYS_PY!"=="" (
            py -3 --version >nul 2>&1 && set "SYS_PY=py -3"
        )
        if "!SYS_PY!"=="" (
            echo [ERROR] Python 3.10+ was not found on this computer.
            echo Please download Python from https://www.python.org/downloads/
            echo and check Add Python to PATH during installation.
            echo.
            pause
            exit /b 1
        )
        echo [INFO] Creating Python virtual environment using !SYS_PY!...
        !SYS_PY! -m venv "!VENV_DIR!"
        if !errorlevel! neq 0 (
            echo [ERROR] Failed to create virtual environment.
            pause
            exit /b 1
        )
    )

    echo [INFO] Installing packages from backend\requirements.txt...
    "!VENV_PY!" -m pip install --prefer-binary -r "%PROJECT_DIR%\backend\requirements.txt"
    if !errorlevel! neq 0 (
        echo.
        echo [WARN] Full requirements install had issues. Attempting direct install of core server...
        "!VENV_PY!" -m pip install --prefer-binary uvicorn fastapi sqlalchemy pydantic pydantic-settings python-multipart pyjwt bcrypt pandas numpy scikit-learn
    )

    rem Verify uvicorn is now definitely present
    "!VENV_PY!" -c "import uvicorn" >nul 2>&1
    if !errorlevel! neq 0 (
        echo.
        echo ================================================================================
        echo   [ERROR] Could not install uvicorn.
        echo   Please verify your computer has an active internet connection.
        echo ================================================================================
        echo.
        pause
        exit /b 1
    )
    echo [OK] Backend dependencies verified successfully!
    echo.
)

rem 3. Verify Frontend node_modules
if not exist "%PROJECT_DIR%\frontend\node_modules\.bin\vite.cmd" (
    echo ================================================================================
    echo   [AUTOMATED SETUP] Installing frontend web packages via npm install...
    echo ================================================================================
    echo.
    cd /d "%PROJECT_DIR%\frontend"
    call npm install --no-audit --no-fund
    cd /d "%PROJECT_DIR%"
)

rem 4. Execute the launcher
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PROJECT_DIR%\scripts\start.ps1"
if errorlevel 1 (
    echo.
    echo ================================================================================
    echo   [ERROR] Launcher encountered an error.
    echo ================================================================================
    echo.
    if exist "%PROJECT_DIR%\logs\backend_error.log" (
        echo --- [BACKEND ERROR LOG] ---
        powershell.exe -NoProfile -Command "Get-Content -Path '%PROJECT_DIR%\logs\backend_error.log' -Tail 15"
        echo ---------------------------
        echo.
    )
    if exist "%PROJECT_DIR%\logs\backend.log" (
        echo --- [BACKEND LOG LAST 15 LINES] ---
        powershell.exe -NoProfile -Command "Get-Content -Path '%PROJECT_DIR%\logs\backend.log' -Tail 15"
        echo -----------------------------------
        echo.
    )
    pause
    exit /b 1
)

exit /b 0
