#Requires -Version 5.1
# Prepares a laptop for CareerOps local run (H2 test profile + frontend).
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $Root "backend\pom.xml"))) {
  throw "Run from repo: .\scripts\bootstrap-local.ps1"
}

Write-Host "== CareerOps local bootstrap ==" -ForegroundColor Cyan
Write-Host "Repo: $Root"

$java = Get-Command java -ErrorAction SilentlyContinue
if (-not $java) { throw "Java not found on PATH. Install JDK 21+." }
# java -version writes to stderr; do not treat that as a terminating error
$verText = (cmd /c "java -version 2>&1" | Out-String)
if ($verText -match 'version\s+"(\d+)') {
  $major = [int]$Matches[1]
  if ($major -lt 21) { throw "Java $major found; need JDK 21+." }
  Write-Host "OK Java $major"
} else {
  Write-Warning "Could not parse Java version: $verText"
}

if (-not (Test-Path (Join-Path $Root "backend\mvnw.cmd"))) {
  throw "backend/mvnw.cmd is missing. Restore the project Maven Wrapper."
}
Write-Host "OK project Maven Wrapper"

$dbDir = Join-Path $env:USERPROFILE ".careerops\db"
New-Item -ItemType Directory -Force -Path $dbDir | Out-Null
Write-Host "OK H2 dir $dbDir"

Write-Host ""
Write-Host "Bootstrap done. Next:" -ForegroundColor Green
Write-Host "  .\scripts\start-backend.ps1"
Write-Host "  cd frontend; npm install; npm run dev"
Write-Host "Login: dev@careerops.ie / password"
Write-Host "Optional: set FIRECRAWL_API_KEY in backend/.env for Firecrawl job ingest / company careers."
