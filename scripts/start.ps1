# Explainable AI Analytics Platform - Intelligent Application Launcher
# scripts/start.ps1

$ErrorActionPreference = "Continue"

# 1. Dynamic Path Resolution
$PSScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $PSScriptDir

# Ensure logs directory
$LogsDir = Join-Path $ProjectRoot "logs"
if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
}

$global:CurrentLogFile = Join-Path $LogsDir "start.log"
$backendLogFile        = Join-Path $LogsDir "backend.log"
$backendErrFile        = Join-Path $LogsDir "backend_error.log"
$frontendLogFile       = Join-Path $LogsDir "frontend.log"
$frontendErrFile       = Join-Path $LogsDir "frontend_error.log"
$pidFile               = Join-Path $LogsDir "app.pid"

# Source common functions
. (Join-Path $PSScriptDir "common.ps1")

Write-Host ""
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host "     EXPLAINABLE AI PLATFORM - ONE-CLICK LAUNCHER & PROCESS MONITOR             " -ForegroundColor Cyan
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host ""

Log-Info "Launcher started at $(Get-Timestamp)"
Log-Info "Project Directory: $ProjectRoot"

# ---------------------------------------------------------------------------------------------
# STEP 1: Quick Environment & Dependency Health Check
# ---------------------------------------------------------------------------------------------
Log-Info "--- [STEP 1] Environment & Dependency Health Check ---"

$FrontendDir = Join-Path $ProjectRoot "frontend"
$BackendDir  = Join-Path $ProjectRoot "backend"
$VenvPython  = Join-Path $BackendDir ".venv\Scripts\python.exe"
$NodeModules = Join-Path $FrontendDir "node_modules"

$needsInstall = $false

if (-not (Test-Path $VenvPython)) {
    Log-Warn "Python virtual environment missing at $VenvPython"
    $needsInstall = $true
} else {
    # Verify that venv python can execute AND has required backend modules (uvicorn, fastapi)
    try {
        $testOut = (& $VenvPython -c "import uvicorn, fastapi; print('VENV_HEALTHY')" 2>&1) -join " "
        if ($testOut -notmatch "VENV_HEALTHY") {
            Log-Warn "Virtual environment is missing required backend packages (uvicorn/fastapi): $testOut"
            $needsInstall = $true
        }
    } catch {
        Log-Warn "Virtual environment cannot execute on this laptop: $_"
        $needsInstall = $true
    }
}

if (-not (Test-Path $NodeModules)) {
    Log-Warn "Frontend node_modules missing at $NodeModules"
    $needsInstall = $true
}

if ($needsInstall) {
    Log-Fix "Prerequisites missing. Automatically launching automated installer..."
    & (Join-Path $PSScriptDir "install.ps1")
    if ($LASTEXITCODE -ne 0) {
        Log-Error "Installation repair failed. Please check $LogsDir\install.log"
        exit 1
    }
} else {
    Log-Ok "Virtual environment and frontend packages verified"
}

# ---------------------------------------------------------------------------------------------
# STEP 2: Port & Duplicate Instance Detection
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STEP 2] Port Availability & Instance Detection ---"

$defaultBackendPort  = 8000
$defaultFrontendPort = 5173

$backendPort  = $defaultBackendPort
$frontendPort = $defaultFrontendPort

# Test if application is already running
$backendOnline  = Test-HttpHealth "http://127.0.0.1:$defaultBackendPort/"
$frontendOnline = Test-HttpHealth "http://127.0.0.1:$defaultFrontendPort/"

if ($backendOnline -and $frontendOnline) {
    Log-Ok "Active application instance detected already running on ports $defaultBackendPort (API) and $defaultFrontendPort (Web)!"
    Log-Info "Opening default browser to existing instance: http://127.0.0.1:$defaultFrontendPort..."
    Start-Process "http://127.0.0.1:$defaultFrontendPort"
    Write-Host ""
    Write-Host "================================================================================" -ForegroundColor Cyan
    Write-Host "  Application is already active. Opened in default browser.                      " -ForegroundColor Green
    Write-Host "================================================================================" -ForegroundColor Cyan
    exit 0
}

# Check backend port
if (Test-PortOccupied $backendPort) {
    if (-not $backendOnline) {
        $occupyingPid = Get-PortProcessId $backendPort
        Log-Warn "Port $backendPort is occupied by an external process (PID: $occupyingPid)"
        $backendPort = Find-AvailablePort ($defaultBackendPort + 1)
        Log-Fix "Assigned alternative available backend port: $backendPort"
    } else {
        Log-Ok "Reusing currently active backend on port $backendPort"
    }
} else {
    Log-Ok "Backend port $backendPort is free and available"
}

# Check frontend port
if (Test-PortOccupied $frontendPort) {
    if (-not $frontendOnline) {
        $occupyingPid = Get-PortProcessId $frontendPort
        Log-Warn "Port $frontendPort is occupied by an external process (PID: $occupyingPid)"
        $frontendPort = Find-AvailablePort ($defaultFrontendPort + 1)
        Log-Fix "Assigned alternative available frontend port: $frontendPort"
    } else {
        Log-Ok "Reusing currently active frontend on port $frontendPort"
    }
} else {
    Log-Ok "Frontend port $frontendPort is free and available"
}

# ---------------------------------------------------------------------------------------------
# STEP 3: Service Startup & Health Verification
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STEP 3] Starting Application Services ---"

$backendPid = $null
$frontendPid = $null

# 3.1 Start Backend (FastAPI + Uvicorn)
if (-not $backendOnline) {
    Log-Info "Launching FastAPI Backend on http://127.0.0.1:$backendPort..."
    
    # Clean previous backend logs
    if (Test-Path $backendLogFile) { Remove-Item -Path $backendLogFile -Force -ErrorAction SilentlyContinue }
    if (Test-Path $backendErrFile) { Remove-Item -Path $backendErrFile -Force -ErrorAction SilentlyContinue }

    try {
        $backendProc = Start-Process -FilePath $VenvPython `
            -ArgumentList "-m uvicorn backend.main:app --host 127.0.0.1 --port $backendPort" `
            -WorkingDirectory $ProjectRoot `
            -RedirectStandardOutput $backendLogFile `
            -RedirectStandardError $backendErrFile `
            -PassThru -WindowStyle Hidden

        $backendPid = $backendProc.Id
        Log-Info "Backend process spawned (PID: $backendPid). Waiting for API initialization..."
    } catch {
        Log-Error "Failed to spawn Python backend process: $_"
        exit 1
    }

    # Poll health check
    $backendHealthy = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-HttpHealth "http://127.0.0.1:$backendPort/") {
            $backendHealthy = $true
            break
        }
        if ($backendProc.HasExited) {
            Start-Sleep -Milliseconds 300
            Log-Error "Backend process exited prematurely (Exit code: $($backendProc.ExitCode))."
            Write-Host ""
            Write-Host "==================== [CRITICAL BACKEND ERROR] ====================" -ForegroundColor Red
            if (Test-Path $backendErrFile) {
                Get-Content -Path $backendErrFile | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
            }
            if (Test-Path $backendLogFile) {
                Get-Content -Path $backendLogFile | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
            }
            Write-Host "==================================================================" -ForegroundColor Red
            Write-Host ""
            exit 1
        }
    }

    if ($backendHealthy) {
        Log-Ok "Backend API is online and responding at http://127.0.0.1:$backendPort (PID: $backendPid)"
    } else {
        Log-Error "Backend health check timed out. Check $backendLogFile and $backendErrFile for details."
        exit 1
    }
}

# 3.2 Start Frontend (Vite + React)
if (-not $frontendOnline) {
    Log-Info "Launching Vite Frontend on http://127.0.0.1:$frontendPort..."

    if (Test-Path $frontendLogFile) { Remove-Item -Path $frontendLogFile -Force -ErrorAction SilentlyContinue }
    if (Test-Path $frontendErrFile) { Remove-Item -Path $frontendErrFile -Force -ErrorAction SilentlyContinue }

    # Pass API URL to Vite dev server environment
    $env:VITE_API_URL = "http://127.0.0.1:$backendPort/api"

    try {
        $frontendProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList "/c npm run dev -- --host 127.0.0.1 --port $frontendPort" `
            -WorkingDirectory $FrontendDir `
            -RedirectStandardOutput $frontendLogFile `
            -RedirectStandardError $frontendErrFile `
            -PassThru -WindowStyle Hidden

        $frontendPid = $frontendProc.Id
        Log-Info "Frontend process spawned (PID: $frontendPid). Waiting for Vite server..."
    } catch {
        Log-Error "Failed to spawn frontend process: $_"
        exit 1
    }

    # Poll health check
    $frontendHealthy = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-HttpHealth "http://127.0.0.1:$frontendPort/") {
            $frontendHealthy = $true
            break
        }
        if ($frontendProc.HasExited) {
            Start-Sleep -Milliseconds 300
            Log-Error "Frontend process exited prematurely (Exit code: $($frontendProc.ExitCode))."
            Write-Host ""
            Write-Host "==================== [CRITICAL FRONTEND ERROR] ====================" -ForegroundColor Red
            if (Test-Path $frontendErrFile) {
                Get-Content -Path $frontendErrFile | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
            }
            if (Test-Path $frontendLogFile) {
                Get-Content -Path $frontendLogFile | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
            }
            Write-Host "===================================================================" -ForegroundColor Red
            Write-Host ""
            exit 1
        }
    }

    if ($frontendHealthy) {
        Log-Ok "Frontend Web App is online and responding at http://127.0.0.1:$frontendPort (PID: $frontendPid)"
    } else {
        Log-Error "Frontend health check timed out. Check $frontendLogFile for details."
        exit 1
    }
}

# Save PID file
$pidsData = @{
    backendPid   = $backendPid
    frontendPid  = $frontendPid
    backendPort  = $backendPort
    frontendPort = $frontendPort
    timestamp    = Get-Timestamp
} | ConvertTo-Json

Set-Content -Path $pidFile -Value $pidsData -Encoding UTF8

# ---------------------------------------------------------------------------------------------
# STEP 4: Launch Browser & Display Operational Dashboard
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "Opening default web browser to: http://127.0.0.1:$frontendPort..."
Start-Process "http://127.0.0.1:$frontendPort"

Write-Host ""
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host "            APPLICATION SUCCESSFULLY STARTED & RUNNING                          " -ForegroundColor Green
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Web Dashboard   : " -NoNewline -ForegroundColor White
Write-Host "http://127.0.0.1:$frontendPort" -ForegroundColor Cyan
Write-Host "  REST API Root   : " -NoNewline -ForegroundColor White
Write-Host "http://127.0.0.1:$backendPort" -ForegroundColor Cyan
Write-Host "  Swagger Docs    : " -NoNewline -ForegroundColor White
Write-Host "http://127.0.0.1:$backendPort/docs" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Backend Log     : $backendLogFile" -ForegroundColor Gray
Write-Host "  Frontend Log    : $frontendLogFile" -ForegroundColor Gray
Write-Host "  Startup Log     : $global:CurrentLogFile" -ForegroundColor Gray
Write-Host ""
Write-Host "  [Note] Services are running in background. To stop services, run 'stop.bat'   " -ForegroundColor Yellow
Write-Host "         or close the processes associated with PIDs in logs/app.pid.           " -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host ""

exit 0
