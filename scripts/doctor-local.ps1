#Requires -Version 5.1
# Diagnoses why CareerOps backend fails on a laptop. Exit 0 = ready; 1 = fix listed issues.
$ErrorActionPreference = "Continue"
$Root = Split-Path -Parent $PSScriptRoot
$fail = 0

function Ok($m) { Write-Host "[OK]  $m" -ForegroundColor Green }
function Bad($m) { Write-Host "[FAIL] $m" -ForegroundColor Red; $script:fail = 1 }
function Warn($m) { Write-Host "[WARN] $m" -ForegroundColor Yellow }

Write-Host "== CareerOps doctor (local H2 stack) ==" -ForegroundColor Cyan

# Java 21+
$java = Get-Command java -ErrorAction SilentlyContinue
if (-not $java) {
  Bad "Java not on PATH. Install JDK 21+ and reopen the terminal."
} else {
  $verText = (cmd /c "java -version 2>&1" | Out-String)
  if ($verText -match 'version\s+"(\d+)') {
    $major = [int]$Matches[1]
    if ($major -lt 21) { Bad "Java $major found; need 21+. $verText" } else { Ok "Java $major" }
  } else { Warn "Could not parse Java version: $verText" }
}

# Maven
if (Test-Path (Join-Path $Root "backend\mvnw.cmd")) {
  Ok "Project Maven Wrapper present (no global Maven needed)"
} else { Bad "backend/mvnw.cmd missing" }

# Node (frontend)
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Warn "Node not on PATH (needed for the frontend)."
} else {
  $nv = (node -v)
  Ok "Node $nv"
}

# Port 8100
$listen = Get-NetTCPConnection -LocalPort 8100 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listen) {
  try {
    $h = (Invoke-WebRequest -Uri "http://127.0.0.1:8100/api/health" -UseBasicParsing -TimeoutSec 3).Content
    Ok "Backend already up on :8100 ($h)"
  } catch {
    Warn "Port 8100 in use by PID $($listen.OwningProcess) but /api/health failed. Stop that process and retry."
  }
} else {
  Ok "Port 8100 free (backend not running yet)"
}

# H2 lock
$lock = Join-Path $env:USERPROFILE ".careerops\db\careerops.lock.db"
if (Test-Path $lock) {
  Warn "H2 lock file exists ($lock). If backend won't start, stop other Java processes or delete the lock after stopping Java."
}

# backend/.env blank secret trap
$backendEnv = Join-Path $Root "backend\.env"
if (Test-Path $backendEnv) {
  $blank = @()
  Get-Content $backendEnv | ForEach-Object {
    if ($_ -match '^\s*(APP_INTERNAL_SECRET|APP_MASTER_KEK|JWT_PRIVATE_KEY_PEM|JWT_PUBLIC_KEY_PEM)=\s*$') {
      $blank += $Matches[1]
    }
  }
  if ($blank.Count -gt 0) {
    Warn ("backend/.env has blank: " + ($blank -join ", ") + " - OK for test profile (defaults fill in). Do NOT set SPRING_PROFILES_ACTIVE=dev without real values.")
  } else {
    Ok "backend/.env present"
  }
} else {
  Ok "No backend/.env (fine for H2 test profile)"
}

Write-Host ""
if ($fail -ne 0) {
  Write-Host "Doctor found problems. Fix the [FAIL] lines, then:" -ForegroundColor Red
  Write-Host "  .\scripts\bootstrap-local.ps1"
  Write-Host "  .\scripts\start-backend.ps1"
  exit 1
}
Write-Host "Doctor passed. Start with: .\scripts\start-backend.ps1" -ForegroundColor Green
exit 0
