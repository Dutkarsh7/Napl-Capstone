# start-all.ps1
# Multi-process launcher for Smart Pharmacy (Go + F# + Gemini + Vite)

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Starting Smart Pharmacy - Ethical Medicine Generator    " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$projectRoot = Split-Path -Parent $PSScriptRoot

# 1. Start F# Validation Microservice
Write-Host "[1/3] Starting F# Validation Service on port 5005..." -ForegroundColor Green
$fsharpProcess = Start-Process -FilePath "dotnet" -ArgumentList "run" -WorkingDirectory "$projectRoot\services\validation" -PassThru

# 2. Start Go Backend (with Gemini API integration)
Write-Host "[2/3] Starting Go Backend on port 8080..." -ForegroundColor Green
$goProcess = Start-Process -FilePath "go" -ArgumentList "run", ".\cmd\server" -WorkingDirectory "$projectRoot\apps\backend" -PassThru

# 3. Start Frontend
Write-Host "[3/3] Starting TypeScript/Vite Frontend on port 5173..." -ForegroundColor Green
$frontendProcess = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory "$projectRoot\apps\frontend" -PassThru

Start-Sleep -Seconds 3

Write-Host ""
Write-Host "All services have been initiated!" -ForegroundColor Cyan
Write-Host "----------------------------------------------------------"
Write-Host "  Web Frontend:        http://localhost:5173" -ForegroundColor Yellow
Write-Host "  Go REST Backend:     http://localhost:8080" -ForegroundColor White
Write-Host "  F# Validation Svc:   http://localhost:5005" -ForegroundColor White
Write-Host "----------------------------------------------------------"
Write-Host "Demo Account: customer@pharmacy.local / CustomerPass123!" -ForegroundColor Yellow
Write-Host "Note: Add GEMINI_API_KEY in .env before uploading prescriptions." -ForegroundColor Cyan
Write-Host ""
Write-Host "Press Ctrl+C or close the terminal to stop."

try {
    Wait-Process -Id $frontendProcess.Id
} finally {
    Write-Host "Stopping all background processes..." -ForegroundColor Yellow
    Stop-Process -Id $fsharpProcess.Id -ErrorAction SilentlyContinue
    Stop-Process -Id $goProcess.Id -ErrorAction SilentlyContinue
    Stop-Process -Id $frontendProcess.Id -ErrorAction SilentlyContinue
}
