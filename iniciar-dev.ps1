# Script rápido para levantar Backend (puerto 4000) y Frontend (puerto 5173)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Iniciando Backend Express + MySQL en http://localhost:4000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; npm run dev"

Write-Host "Iniciando Frontend React + Vite en http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"
