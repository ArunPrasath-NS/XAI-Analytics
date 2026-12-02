# Explainable AI Analytics Platform - Safe Service Shutdown Script
# scripts/stop.ps1

$PSScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $PSScriptDir
$LogsDir     = Join-Path $ProjectRoot "logs"
$pidFile     = Join-Path $LogsDir "app.pid"

. (Join-Path $PSScriptDir "common.ps1")

Write-Host ""
Log-Info "Stopping Explainable AI application services..."

if (Test-Path $pidFile) {
    try {
        $pidsJson = Get-Content -Path $pidFile -Raw | ConvertFrom-Json
        
        if ($pidsJson.backendPid) {
            $bPid = [int]$pidsJson.backendPid
            try {
                $proc = Get-Process -Id $bPid -ErrorAction SilentlyContinue
                if ($proc) {
                    Stop-Process -Id $bPid -Force -ErrorAction SilentlyContinue
                    Log-Ok "Terminated backend process (PID: $bPid)"
                }
            } catch {}
        }

        if ($pidsJson.frontendPid) {
            $fPid = [int]$pidsJson.frontendPid
            try {
                $proc = Get-Process -Id $fPid -ErrorAction SilentlyContinue
                if ($proc) {
                    # Stop child tree for cmd.exe / npm
                    cmd.exe /c "taskkill /F /T /PID $fPid" 2>&1 | Out-Null
                    Log-Ok "Terminated frontend process (PID: $fPid)"
                }
            } catch {}
        }

        Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue
        Log-Ok "Application shutdown completed."
    } catch {
        Log-Warn "Could not read or parse PID file: $_"
    }
} else {
    Log-Info "No active PID file found. Checking standard application ports..."
    
    # Check port 8000
    $bPid = Get-PortProcessId 8000
    if ($bPid) {
        try {
            Stop-Process -Id $bPid -Force -ErrorAction SilentlyContinue
            Log-Ok "Stopped process on backend port 8000 (PID: $bPid)"
        } catch {}
    }

    # Check port 5173
    $fPid = Get-PortProcessId 5173
    if ($fPid) {
        try {
            cmd.exe /c "taskkill /F /T /PID $fPid" 2>&1 | Out-Null
            Log-Ok "Stopped process on frontend port 5173 (PID: $fPid)"
        } catch {}
    }
}
Write-Host ""
