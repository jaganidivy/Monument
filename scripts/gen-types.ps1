# Regenerates src/types/database.ts from the linked Supabase project (or local DB with -Local).
# Never hand-edit src/types/database.ts after generation (architecture.md I18).

param(
  [switch]$Local
)

$ErrorActionPreference = "Stop"
$Target = if ($Local) { "--local" } else { "--linked" }
$OutputPath = Join-Path $PSScriptRoot "..\src\types\database.ts"

$types = npx supabase gen types typescript $Target --schema public
if ($LASTEXITCODE -ne 0) {
  throw "supabase gen types failed with exit code $LASTEXITCODE"
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($OutputPath, ($types -join "`n") + "`n", $utf8NoBom)
Write-Host "Wrote $OutputPath"
