#Requires -Version 5.1
# Starts the Java backend on the portable H2 test profile (:8100).
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Backend = Join-Path $Root "backend"
if (-not (Test-Path (Join-Path $Backend "pom.xml"))) {
  throw "backend/pom.xml not found"
}

& (Join-Path $PSScriptRoot "bootstrap-local.ps1")

$env:SPRING_PROFILES_ACTIVE = "test"

# Export non-blank keys from backend/.env. Strip inline # comments so
# placeholder lines like `APP_MASTER_KEK=  # generate…` stay blank and the
# test-profile defaults apply. Skip datasource keys — test profile needs H2.
$backendEnv = Join-Path $Backend ".env"
if (Test-Path $backendEnv) {
  Get-Content $backendEnv | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)=(.*)$') {
      $k = $matches[1].Trim()
      $v = $matches[2]
      # Drop unquoted trailing comment; keep # inside quoted values.
      if ($v -notmatch '^\s*"' -and $v -match '#') {
        $v = ($v -split '#', 2)[0]
      }
      $v = $v.Trim().Trim('"').Trim("'")
      # Prefix match: SPRING_DATASOURCE_URL / _USERNAME / _PASSWORD must all be skipped.
      if ($v -ne "" -and $k -notmatch '^(SPRING_DATASOURCE_|DATABASE_URL$|DATABASE_USERNAME$|DATABASE_PASSWORD$)') {
        Set-Item -Path "Env:$k" -Value $v
      }
    }
  }
}

# Local test profile: force H2-safe crypto defaults so placeholder .env values
# (also pulled in by spring.config.import) cannot break boot. Prod/dev never use this script.
$env:APP_MASTER_KEK = "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB="
$env:APP_ENCRYPTION_KEY = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
$env:APP_INTERNAL_SECRET = "test-internal-trust-secret-minimum-32-characters-long"
$env:APP_OTP_PEPPER = "local-dev-only-change-in-prod-32chars-min"
@('SPRING_DATASOURCE_URL','SPRING_DATASOURCE_USERNAME','SPRING_DATASOURCE_PASSWORD','DATABASE_URL','DATABASE_USERNAME','DATABASE_PASSWORD','JWT_PRIVATE_KEY_PEM','JWT_PUBLIC_KEY_PEM','JWT_PRIVATE_KEY','JWT_PUBLIC_KEY') | ForEach-Object {
  Remove-Item "Env:$_" -ErrorAction SilentlyContinue
}

# Free port 8100 / leftover Java holding the H2 file lock
$listen = Get-NetTCPConnection -LocalPort 8100 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listen) {
  Stop-Process -Id $listen.OwningProcess -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  Write-Host "Stopped previous process on :8100"
}

Write-Host "Starting backend (profile=test, port 8100)..." -ForegroundColor Cyan
Set-Location $Backend
& (Join-Path $Backend "mvnw.cmd") -Prun spring-boot:run "-Dspring-boot.run.profiles=test"
