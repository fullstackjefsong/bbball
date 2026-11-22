$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error 'BBBall requires Node.js 20 or newer. Install Node.js, then run this launcher again.'
    exit 1
}
Write-Host 'Starting BBBall. Open http://localhost:4173 in your browser.'
Write-Host 'Keep this window open while playing, or install the offline app from your browser.'
node server.mjs
