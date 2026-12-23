$ErrorActionPreference = 'Stop'

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
    Write-Host 'No encuentro Node.js en PATH.' -ForegroundColor Red
    Write-Host 'Instala Node.js LTS desde https://nodejs.org/en/download/ y cierra y vuelve a abrir PowerShell.' -ForegroundColor Yellow
    exit 1
}

$nodeVersionText = (& $nodeCommand.Source --version).TrimStart('v')
if ([version]$nodeVersionText -lt [version]'24.0.0') {
    Write-Host "Encontré Node.js $nodeVersionText; Candelaria Wasi requiere Node.js 24 o posterior." -ForegroundColor Red
    Write-Host 'Instala una versión LTS desde https://nodejs.org/en/download/.' -ForegroundColor Yellow
    exit 1
}

Set-Location -LiteralPath $PSScriptRoot
Write-Host 'Iniciando Candelaria Wasi en http://localhost:8080' -ForegroundColor Green
& $nodeCommand.Source (Join-Path $PSScriptRoot 'server.mjs')
