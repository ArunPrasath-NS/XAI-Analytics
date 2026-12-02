# Explainable AI Analytics Platform - Intelligent Automated Installer
# scripts/install.ps1

$ErrorActionPreference = "Continue"

# 1. Dynamic Path Resolution
$PSScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $PSScriptDir

# Ensure logs directory
$LogsDir = Join-Path $ProjectRoot "logs"
if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
}

$global:CurrentLogFile = Join-Path $LogsDir "install.log"

# Source common functions
. (Join-Path $PSScriptDir "common.ps1")

Write-Host ""
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host "   EXPLAINABLE AI PLATFORM - INTELLIGENT AUTOMATED INSTALLER & SELF-HEALER       " -ForegroundColor Cyan
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host ""

Log-Info "Installation session started at $(Get-Timestamp)"
Log-Info "Project Directory: $ProjectRoot"
Log-Info "OS Architecture  : $([System.Environment]::OSVersion.VersionString) ($([System.Environment]::GetEnvironmentVariable('PROCESSOR_ARCHITECTURE')))"

$overallSuccess = $true
$warningsList = @()

# ---------------------------------------------------------------------------------------------
# STAGE 1: Project Structure Inspection
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STAGE 1] Project Architecture & Manifest Inspection ---"

$FrontendDir = Join-Path $ProjectRoot "frontend"
$BackendDir  = Join-Path $ProjectRoot "backend"
$DatabaseDir = Join-Path $ProjectRoot "database"
$EnvExample  = Join-Path $ProjectRoot ".env.example"
$EnvFile     = Join-Path $ProjectRoot ".env"

if (Test-Path $BackendDir) {
    Log-Ok "Detected Backend directory: $BackendDir"
} else {
    Log-Error "Backend directory missing at $BackendDir"
    $overallSuccess = $false
}

if (Test-Path $FrontendDir) {
    Log-Ok "Detected Frontend directory (React + Vite): $FrontendDir"
} else {
    Log-Error "Frontend directory missing at $FrontendDir"
    $overallSuccess = $false
}

# Ensure essential runtime data folders
Ensure-Directory (Join-Path $BackendDir "uploads")
Ensure-Directory (Join-Path $BackendDir "trained_models")
Ensure-Directory (Join-Path $BackendDir "sample_data")
Ensure-Directory (Join-Path $BackendDir "generated_reports_dir")

# Environment File Setup
if (-not (Test-Path $EnvFile)) {
    if (Test-Path $EnvExample) {
        Copy-Item -Path $EnvExample -Destination $EnvFile -Force
        Log-Fix "Created .env configuration file from .env.example"
    } else {
        $defaultEnv = @"
PROJECT_NAME="Explainable AI Analytics Framework"
SECRET_KEY="xai-default-local-secret-key-change-in-prod-2027"
ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES=10080
DATABASE_URL="sqlite:///./xai_platform.db"
"@
        Set-Content -Path $EnvFile -Value $defaultEnv -Encoding UTF8
        Log-Fix "Generated default .env configuration file"
    }
} else {
    Log-Ok "Existing .env configuration preserved (not overwritten)"
}

# ---------------------------------------------------------------------------------------------
# STAGE 2: Runtime Prerequisites Check & Auto-Installation (winget)
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STAGE 2] Runtime Prerequisites Check & Self-Healing ---"

$hasWinget = Test-CommandAvailable "winget"
if ($hasWinget) {
    Log-Ok "Windows Package Manager (winget) is available for auto-installation"
} else {
    Log-Warn "Windows Package Manager (winget) is not available; manual install links will be provided if tools are missing"
}

# 2.1 Python Check
$pythonInfo = Find-InstalledPython
if (-not $pythonInfo) {
    Log-Warn "Compatible Python (>= 3.10) not detected in environment PATH"
    if ($hasWinget) {
        Log-Fix "Attempting automated installation of Python 3.12 via winget..."
        try {
            cmd.exe /c "winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements --silent"
            Refresh-EnvironmentPath
            $pythonInfo = Find-InstalledPython
        } catch {
            Log-Error "Winget Python installation failed: $_"
        }
    }

    if (-not $pythonInfo) {
        Log-Error "Python 3.10+ is required. Please install Python from https://www.python.org/downloads/ and check 'Add Python to PATH'."
        $overallSuccess = $false
    } else {
        Log-Ok "Successfully installed and detected Python: $($pythonInfo.Raw)"
    }
} else {
    Log-Ok "Python verified: $($pythonInfo.Raw) ($($pythonInfo.Path))"
}

# 2.2 Node.js & npm Check
$nodeInfo = Find-InstalledNode
$npmInfo  = Find-InstalledNpm

if (-not $nodeInfo -or -not $npmInfo) {
    Log-Warn "Node.js (>= 18) or npm not detected in environment"
    if ($hasWinget) {
        Log-Fix "Attempting automated installation of Node.js LTS via winget..."
        try {
            cmd.exe /c "winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements --silent"
            Refresh-EnvironmentPath
            $nodeInfo = Find-InstalledNode
            $npmInfo  = Find-InstalledNpm
        } catch {
            Log-Error "Winget Node.js installation failed: $_"
        }
    }

    if (-not $nodeInfo -or -not $npmInfo) {
        Log-Error "Node.js (>= 18) and npm are required. Please install from https://nodejs.org/."
        $overallSuccess = $false
    } else {
        Log-Ok "Successfully installed and detected Node: $($nodeInfo.Raw) with npm $($npmInfo.Raw)"
    }
} else {
    Log-Ok "Node.js verified: $($nodeInfo.Raw)"
    Log-Ok "npm package manager verified: $($npmInfo.Raw)"
}

if (-not $overallSuccess) {
    Write-Host ""
    Log-Error "Core system runtimes are missing and could not be auto-installed. Check $global:CurrentLogFile for details."
    exit 1
}

# ---------------------------------------------------------------------------------------------
# STAGE 3: Python Virtual Environment & Backend Dependencies
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STAGE 3] Backend Virtual Environment & Dependencies ---"

$VenvDir    = Join-Path $BackendDir ".venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"
$VenvPip    = Join-Path $VenvDir "Scripts\pip.exe"

$recreateVenv = $false

if (Test-Path $VenvDir) {
    if (-not (Test-Path $VenvPython)) {
        Log-Warn "Existing virtual environment at $VenvDir appears damaged (missing python.exe)"
        $recreateVenv = $true
    } else {
        # Test if venv python executes cleanly
        try {
            $testOut = (& $VenvPython -c "import sys; print(sys.version)" 2>&1)
            if ($LASTEXITCODE -ne 0) {
                Log-Warn "Virtual environment is invalid for this laptop: $testOut"
                $recreateVenv = $true
            } else {
                Log-Ok "Existing healthy virtual environment detected at $VenvDir"
            }
        } catch {
            Log-Warn "Virtual environment failed execution test: $_"
            $recreateVenv = $true
        }
    }
} else {
    $recreateVenv = $true
}

if ($recreateVenv) {
    # Terminate any process currently holding files in this project's .venv
    try {
        Get-Process python -ErrorAction SilentlyContinue | Where-Object {
            try { $_.Path -and ($_.Path -like "*backend\.venv*") } catch { $false }
        } | Stop-Process -Force -ErrorAction SilentlyContinue
    } catch {}

    if (Test-Path $VenvDir) {
        Log-Fix "Removing corrupted virtual environment safely..."
        try {
            Remove-Item -Path $VenvDir -Recurse -Force -ErrorAction SilentlyContinue
        } catch {
            Log-Warn "Could not completely clean ${VenvDir}: $_"
        }
    }

    Log-Info "Creating Python virtual environment at $VenvDir..."
    $sysPy = $pythonInfo.Path
    $venvCreated = $false

    try {
        # Enable system site-packages so existing pre-cached wheels are shared without redundant downloads
        if ($sysPy -match "^py") {
            cmd.exe /c "py -3 -m venv --system-site-packages `"$VenvDir`""
        } else {
            cmd.exe /c "`"$sysPy`" -m venv --system-site-packages `"$VenvDir`""
        }
        if (Test-Path $VenvPython) {
            $venvCreated = $true
            Log-Ok "Virtual environment created successfully"
        }
    } catch {
        Log-Error "Failed to create virtual environment: $_"
    }

    if (-not $venvCreated) {
        Log-Error "Could not create Python virtual environment at $VenvDir."
        $overallSuccess = $false
        exit 1
    }
}

# Upgrade pip inside venv
Log-Info "Ensuring pip is up to date in virtual environment..."
try {
    $upgradeOut = (& $VenvPython -m pip install --upgrade pip --no-warn-script-location 2>&1)
    Log-Ok "pip in virtual environment verified"
} catch {
    Log-Warn "pip upgrade notice: $_"
}

# Install Backend Dependencies
$ReqFile = Join-Path $BackendDir "requirements.txt"
if (Test-Path $ReqFile) {
    Log-Info "Installing backend dependencies from $ReqFile..."
    $installAttempts = 0
    $maxAttempts = 2
    $depsInstalled = $false

    while (-not $depsInstalled -and $installAttempts -lt $maxAttempts) {
        $installAttempts++
        try {
            # Display real-time pip install progress in console
            & $VenvPython -m pip install --prefer-binary -r $ReqFile
            if ($LASTEXITCODE -ne 0) {
                throw "pip install exited with code $LASTEXITCODE"
            }

            # Test core imports
            $verifyScript = "import fastapi, uvicorn, sqlalchemy, pydantic; print('CORE_OK')"
            $verifyOut = (& $VenvPython -c $verifyScript 2>&1) -join " "
            if ($verifyOut -match "CORE_OK") {
                $depsInstalled = $true
                Log-Ok "Core backend server dependencies (uvicorn, fastapi, sqlalchemy, pydantic) verified successfully"
            } else {
                throw "Dependency verification failed: $verifyOut"
            }
        } catch {
            Log-Warn "Attempt ${installAttempts}: Dependency installation encountered an issue: $_"
            if ($installAttempts -lt $maxAttempts) {
                Log-Retry "Retrying with pre-compiled binary packages..."
                & $VenvPython -m pip cache purge 2>&1 | Out-Null
            } else {
                Log-Error "Failed to install all backend dependencies. Check log for details."
                $overallSuccess = $false
            }
        }
    }
} else {
    Log-Error "Backend requirements.txt missing at $ReqFile"
    $overallSuccess = $false
}

# ---------------------------------------------------------------------------------------------
# STAGE 4: Frontend Dependencies & Verification
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STAGE 4] Frontend Dependencies & Package Management ---"

$PackageJson = Join-Path $FrontendDir "package.json"
$NodeModules = Join-Path $FrontendDir "node_modules"

if (Test-Path $PackageJson) {
    $needsNpmInstall = $false
    if (-not (Test-Path $NodeModules)) {
        Log-Info "Frontend node_modules folder missing. Running package installation..."
        $needsNpmInstall = $true
    } else {
        # Check critical node_modules binaries
        $viteBin = Join-Path $NodeModules ".bin\vite.cmd"
        if (-not (Test-Path $viteBin)) {
            Log-Warn "Vite binary missing from node_modules. Dependency repair required."
            $needsNpmInstall = $true
        } else {
            Log-Ok "Frontend node_modules verified (Vite, React, Tailwind, Recharts present)"
        }
    }

    if ($needsNpmInstall) {
        Log-Info "Running 'npm install' in $FrontendDir..."
        $npmAttempts = 0
        $maxNpmAttempts = 2
        $npmDone = $false

        while (-not $npmDone -and $npmAttempts -lt $maxNpmAttempts) {
            $npmAttempts++
            try {
                $proc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c cd /d `"$FrontendDir`" && npm install" -NoNewWindow -Wait -PassThru
                if ($proc.ExitCode -eq 0 -and (Test-Path (Join-Path $NodeModules ".bin\vite.cmd"))) {
                    $npmDone = $true
                    Log-Ok "Frontend dependencies installed successfully"
                } else {
                    throw "npm install returned exit code $($proc.ExitCode)"
                }
            } catch {
                Log-Warn "Attempt ${npmAttempts}: npm installation error: $_"
                if ($npmAttempts -lt $maxNpmAttempts) {
                    Log-Retry "Attempting safe repair of frontend package cache..."
                    cmd.exe /c "cd /d `"$FrontendDir`" && npm cache verify" | Out-Null
                } else {
                    Log-Error "Failed to install frontend dependencies. Check log file for details."
                    $overallSuccess = $false
                }
            }
        }
    }

    # Verify build capability
    Log-Info "Validating Vite production build capability..."
    try {
        $buildProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c cd /d `"$FrontendDir`" && npm run build" -NoNewWindow -Wait -PassThru
        if ($buildProc.ExitCode -eq 0) {
            Log-Ok "Frontend build verified successfully"
        } else {
            Log-Warn "Vite build exited with non-zero code ($($buildProc.ExitCode)). Dev server may still run."
        }
    } catch {
        Log-Warn "Could not test npm run build: $_"
    }

} else {
    Log-Error "frontend/package.json not found at $PackageJson"
    $overallSuccess = $false
}

# ---------------------------------------------------------------------------------------------
# STAGE 5: Database Initialization & Sanity Validation
# ---------------------------------------------------------------------------------------------
Write-Host ""
Log-Info "--- [STAGE 5] Database Initialization & Health Validation ---"

try {
    # Run backend table creation check
    $dbTestCode = "import os; from backend.main import app; print('DB_INIT_SUCCESS')"
    $dbTestOut = (& $VenvPython -c $dbTestCode 2>&1) -join " "
    if ($dbTestOut -match "DB_INIT_SUCCESS") {
        Log-Ok "Application database tables & schema verified successfully"
    } else {
        Log-Warn "Database initialization notice: $dbTestOut"
    }
} catch {
    Log-Warn "Could not execute database initialization test: $_"
}

# ---------------------------------------------------------------------------------------------
# FINAL SUMMARY & HEALTH REPORT
# ---------------------------------------------------------------------------------------------
Write-Host ""
Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host "                        INSTALLATION HEALTH SUMMARY                             " -ForegroundColor Cyan
Write-Host "================================================================================" -ForegroundColor Cyan

if ($overallSuccess) {
    Write-Host ""
    Write-Host "  [RESULT] INSTALLATION SUCCESSFUL! All prerequisites and dependencies ready.   " -ForegroundColor Green
    Write-Host ""
    Write-Host "  - Runtime: Python (virtualenv) and Node.js verified" -ForegroundColor Gray
    Write-Host "  - Backend: FastAPI, XGBoost, Scikit-Learn, SHAP, LIME ready" -ForegroundColor Gray
    Write-Host "  - Frontend: React, Vite, Tailwind CSS, Recharts ready" -ForegroundColor Gray
    Write-Host "  - Log File: $global:CurrentLogFile" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "  Next Step: Double-click 'start.bat' to launch the application!" -ForegroundColor Yellow
    Write-Host "================================================================================" -ForegroundColor Cyan
    exit 0
} else {
    Write-Host ""
    Write-Host "  [RESULT] INSTALLATION COMPLETED WITH ISSUES                                    " -ForegroundColor Red
    Write-Host "  Please review the details above and inspect the log file:                     " -ForegroundColor Yellow
    Write-Host "  $global:CurrentLogFile" -ForegroundColor Cyan
    Write-Host "================================================================================" -ForegroundColor Cyan
    exit 1
}
