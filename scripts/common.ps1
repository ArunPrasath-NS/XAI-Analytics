# Explainable AI Platform - Common PowerShell Library
# scripts/common.ps1

function Get-Timestamp {
    return (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
}

function Write-LogMessage {
    param(
        [Parameter(Mandatory=$true)][string]$Level,
        [Parameter(Mandatory=$true)][string]$Message,
        [string]$LogFile = ""
    )

    $timestamp = Get-Timestamp
    $tag = "[$Level]"
    $formattedLog = "[$timestamp] $tag $Message"

    # Color scheme for console output
    switch ($Level.ToUpper()) {
        "INFO"  { $color = "Cyan" }
        "OK"    { $color = "Green" }
        "WARN"  { $color = "Yellow" }
        "ERROR" { $color = "Red" }
        "FIX"   { $color = "Magenta" }
        "RETRY" { $color = "DarkYellow" }
        default { $color = "White" }
    }

    Write-Host -NoNewline "$tag " -ForegroundColor $color
    Write-Host $Message

    # Write to log file if specified
    if ($LogFile -ne "") {
        try {
            $dir = Split-Path -Parent $LogFile
            if (-not (Test-Path $dir)) {
                New-Item -ItemType Directory -Path $dir -Force | Out-Null
            }
            Add-Content -Path $LogFile -Value $formattedLog -Encoding UTF8
        } catch {
            # Ignore file logging failures to avoid crashing
        }
    }
}

function Log-Info {
    param([string]$Message, [string]$LogFile = $global:CurrentLogFile)
    Write-LogMessage -Level "INFO" -Message $Message -LogFile $LogFile
}

function Log-Ok {
    param([string]$Message, [string]$LogFile = $global:CurrentLogFile)
    Write-LogMessage -Level "OK" -Message $Message -LogFile $LogFile
}

function Log-Warn {
    param([string]$Message, [string]$LogFile = $global:CurrentLogFile)
    Write-LogMessage -Level "WARN" -Message $Message -LogFile $LogFile
}

function Log-Error {
    param([string]$Message, [string]$LogFile = $global:CurrentLogFile)
    Write-LogMessage -Level "ERROR" -Message $Message -LogFile $LogFile
}

function Log-Fix {
    param([string]$Message, [string]$LogFile = $global:CurrentLogFile)
    Write-LogMessage -Level "FIX" -Message $Message -LogFile $LogFile
}

function Log-Retry {
    param([string]$Message, [string]$LogFile = $global:CurrentLogFile)
    Write-LogMessage -Level "RETRY" -Message $Message -LogFile $LogFile
}

function Ensure-Directory {
    param([string]$Path, [string]$LogFile = $global:CurrentLogFile)
    if (-not (Test-Path $Path)) {
        New-Item -ItemType Directory -Path $Path -Force | Out-Null
        Log-Info "Created directory: $Path" $LogFile
    }
}

function Test-CommandAvailable {
    param([string]$CommandName)
    $cmd = Get-Command $CommandName -ErrorAction SilentlyContinue
    return ($null -ne $cmd)
}

function Refresh-EnvironmentPath {
    param([string]$LogFile = $global:CurrentLogFile)
    try {
        $regMachinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
        $regUserPath    = [Environment]::GetEnvironmentVariable("Path", "User")
        $env:Path       = "$regMachinePath;$regUserPath"
        Log-Info "Refreshed environment PATH from Windows Registry" $LogFile
    } catch {
        Log-Warn "Could not refresh PATH from Registry: $_" $LogFile
    }
}

function Parse-SemanticVersion {
    param([string]$VersionString)
    # Extracts numeric version like 3.12.10 or 24.15.0
    if ($VersionString -match '(\d+\.\d+(\.\d+)?)') {
        try {
            return [version]$matches[1]
        } catch {
            return $null
        }
    }
    return $null
}

function Find-InstalledPython {
    param([string]$LogFile = $global:CurrentLogFile)
    
    # 1. Test 'python' in PATH
    if (Test-CommandAvailable "python") {
        try {
            $verOut = (python --version 2>&1) -join " "
            $semVer = Parse-SemanticVersion $verOut
            if ($semVer -and $semVer.Major -ge 3 -and $semVer.Minor -ge 10) {
                return @{ Path = "python"; Version = $semVer; Raw = $verOut }
            }
        } catch {}
    }

    # 2. Test 'py' launcher
    if (Test-CommandAvailable "py") {
        try {
            $verOut = (py -3 --version 2>&1) -join " "
            $semVer = Parse-SemanticVersion $verOut
            if ($semVer -and $semVer.Major -ge 3 -and $semVer.Minor -ge 10) {
                return @{ Path = "py -3"; Version = $semVer; Raw = $verOut }
            }
        } catch {}
    }

    # 3. Check common Windows installation paths
    $candidatePaths = @(
        "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe",
        "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe",
        "$env:LOCALAPPDATA\Programs\Python\Python310\python.exe",
        "C:\Program Files\Python312\python.exe",
        "C:\Program Files\Python311\python.exe",
        "C:\Program Files\Python310\python.exe"
    )

    foreach ($p in $candidatePaths) {
        if (Test-Path $p) {
            try {
                $verOut = (& $p --version 2>&1) -join " "
                $semVer = Parse-SemanticVersion $verOut
                if ($semVer -and $semVer.Major -ge 3 -and $semVer.Minor -ge 10) {
                    return @{ Path = $p; Version = $semVer; Raw = $verOut }
                }
            } catch {}
        }
    }

    return $null
}

function Find-InstalledNode {
    param([string]$LogFile = $global:CurrentLogFile)
    
    # Check 'node'
    if (Test-CommandAvailable "node") {
        try {
            $verOut = (node --version 2>&1) -join " "
            $semVer = Parse-SemanticVersion $verOut
            if ($semVer) {
                return @{ Path = "node"; Version = $semVer; Raw = $verOut }
            }
        } catch {}
    }

    # Common path
    $candidate = "C:\Program Files\nodejs\node.exe"
    if (Test-Path $candidate) {
        try {
            $verOut = (& $candidate --version 2>&1) -join " "
            $semVer = Parse-SemanticVersion $verOut
            if ($semVer) {
                return @{ Path = $candidate; Version = $semVer; Raw = $verOut }
            }
        } catch {}
    }

    return $null
}

function Find-InstalledNpm {
    param([string]$LogFile = $global:CurrentLogFile)
    
    # Prefer cmd.exe /c npm to avoid powershell.ps1 execution policy restrictions
    try {
        $verOut = (cmd.exe /c "npm --version" 2>&1) -join " "
        $semVer = Parse-SemanticVersion $verOut
        if ($semVer) {
            return @{ Command = "cmd.exe /c npm"; Version = $semVer; Raw = $verOut }
        }
    } catch {}

    return $null
}

function Test-PortOccupied {
    param([int]$Port)
    try {
        $tcpConn = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
        return ($null -ne $tcpConn -and $tcpConn.Count -gt 0)
    } catch {
        # Fallback using Netstat
        $found = (cmd.exe /c "netstat -ano | findstr :$Port" 2>&1)
        return ($found -and $found.Trim().Length -gt 0)
    }
}

function Get-PortProcessId {
    param([int]$Port)
    try {
        $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($conn -and $conn.OwningProcess) {
            return $conn.OwningProcess
        }
    } catch {}

    # Netstat fallback
    try {
        $lines = cmd.exe /c "netstat -ano | findstr :$Port"
        foreach ($line in ($lines -split "`r?`n")) {
            if ($line -match 'LISTENING\s+(\d+)') {
                return [int]$matches[1]
            }
        }
    } catch {}

    return $null
}

function Find-AvailablePort {
    param([int]$StartPort, [int]$MaxTries = 20)
    $testPort = $StartPort
    for ($i = 0; $i -lt $MaxTries; $i++) {
        if (-not (Test-PortOccupied $testPort)) {
            return $testPort
        }
        $testPort++
    }
    return $StartPort
}

function Test-HttpHealth {
    param(
        [string]$Url,
        [int]$TimeoutSeconds = 2
    )
    try {
        $req = [System.Net.WebRequest]::Create($Url)
        $req.Timeout = $TimeoutSeconds * 1000
        $req.Method = "GET"
        $resp = $req.GetResponse()
        $code = [int]$resp.StatusCode
        $resp.Close()
        return ($code -ge 200 -and $code -lt 400)
    } catch {
        return $false
    }
}
