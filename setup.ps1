param(
  [string]$Model = "llama3.2:3b"
)

$ErrorActionPreference = "Stop"

function Require-Command {
  param(
    [string]$Name,
    [string]$InstallHint
  )

  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host ""
    Write-Host "$Name is not installed or not available in PATH." -ForegroundColor Red
    Write-Host $InstallHint -ForegroundColor Yellow
    exit 1
  }
}

Write-Host "Setting up docsum..." -ForegroundColor Cyan

Require-Command -Name "node" -InstallHint "Install Node.js from https://nodejs.org/"
Require-Command -Name "ollama" -InstallHint "Install Ollama from https://ollama.com/download"

Write-Host ""
Write-Host "Installing Node dependencies..." -ForegroundColor Cyan
cmd /c npm install

Write-Host ""
Write-Host "Pulling Ollama model $Model..." -ForegroundColor Cyan
ollama pull $Model

Write-Host ""
Write-Host "Setup complete." -ForegroundColor Green
Write-Host "Start the app with:" -ForegroundColor Cyan
Write-Host "  cmd /c npm start"
Write-Host ""
Write-Host "Then open http://127.0.0.1:3477" -ForegroundColor Cyan
