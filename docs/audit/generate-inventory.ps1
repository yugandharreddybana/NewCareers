# Regenerate static source declaration inventories for 01_APPLICATION_MAP.md.
# Run from the repository root. No application files or secrets are read.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path '.').Path
$docPath = Join-Path $root 'docs/audit/01_APPLICATION_MAP.md'
$doc = Get-Content -LiteralPath $docPath -Raw

$routeLines = Get-Content -LiteralPath (Join-Path $root 'frontend/src/App.tsx')
$routes = for ($i = 0; $i -lt $routeLines.Count; $i++) {
  if ($routeLines[$i] -match 'path="([^"]+)"') {
    $path = $Matches[1]
    $kind = if ($routeLines[$i] -match '<Navigate') { 'redirect' } else { 'route' }
    "| ``$path`` | $kind | ``frontend/src/App.tsx:$($i+1)`` |"
  }
}
$routesBlock = "<!-- generated route inventory -->`n`n| Path | Declaration | Source |`n|---|---|---|`n" + ($routes -join "`n")
$doc = [regex]::Replace($doc, '<!-- generated route inventory -->[\s\S]*?(?=\n## Backend controller mapping declarations)', [System.Text.RegularExpressions.MatchEvaluator]{ param($match) $routesBlock })

$controllerDir = Join-Path $root 'backend/src/main/java/com/careerops/controller'
$mappings = foreach ($file in (Get-ChildItem $controllerDir -Filter '*.java' | Sort-Object Name)) {
  $lines = Get-Content -LiteralPath $file.FullName
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match '@(RequestMapping|GetMapping|PostMapping|PutMapping|PatchMapping|DeleteMapping)') {
      $annotation = $lines[$i].Trim().Replace('|', '\|')
      "| ``$($file.Name):$($i+1)`` | ``$annotation`` |"
    }
  }
}
$mapBlock = "<!-- generated endpoint inventory -->`n`n| Source | Mapping annotation |`n|---|---|`n" + ($mappings -join "`n")
$doc = [regex]::Replace($doc, '<!-- generated endpoint inventory -->[\s\S]*?(?=\n## Entity source files)', [System.Text.RegularExpressions.MatchEvaluator]{ param($match) $mapBlock })

$modelDir = Join-Path $root 'backend/src/main/java/com/careerops/model'
$entities = foreach ($file in (Get-ChildItem $modelDir -Filter '*.java' | Sort-Object Name)) {
  $lines = Get-Content -LiteralPath $file.FullName
  if ($lines -match '^@Entity|^\s*@Entity') { "- ``$($file.Name)``" }
}
$entityBlock = "<!-- generated entity inventory -->`n`n" + ($entities -join "`n")
$doc = [regex]::Replace($doc, '<!-- generated entity inventory -->[\s\S]*?(?=\n## Scheduler source files)', [System.Text.RegularExpressions.MatchEvaluator]{ param($match) $entityBlock })

$schedulerDir = Join-Path $root 'backend/src/main/java/com/careerops/scheduler'
$schedulers = foreach ($file in (Get-ChildItem $schedulerDir -Filter '*.java' | Sort-Object Name)) {
  $lines = Get-Content -LiteralPath $file.FullName
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match '@Scheduled') {
      "| ``$($file.Name):$($i+1)`` | ``$($lines[$i].Trim())`` |"
    }
  }
}
$schedulerBlock = "<!-- generated scheduler inventory -->`n`n| Source | Schedule annotation |`n|---|---|`n" + ($schedulers -join "`n")
$doc = [regex]::Replace($doc, '<!-- generated scheduler inventory -->[\s\S]*?(?=\n## DTO source inventory|$)', [System.Text.RegularExpressions.MatchEvaluator]{ param($match) $schedulerBlock + "`n" })
Set-Content -LiteralPath $docPath -Value $doc -Encoding utf8
Write-Output "Route declarations: $($routes.Count); mapping annotations: $($mappings.Count); entities: $($entities.Count); schedule annotations: $($schedulers.Count)"
