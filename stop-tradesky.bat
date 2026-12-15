@echo off
title TradeSky - One-Click Stopper
echo ==========================================
echo   Stopping TradeSky Platform...
echo ==========================================

:: 1. Close all TradeSky terminal windows & child Java/Python processes
echo [1/2] Closing microservices and frontend windows...
taskkill /FI "WINDOWTITLE eq TradeSky - *" /T /F >nul 2>&1

:: 2. Optional: Stop Kafka container (uncomment next line if you want Kafka stopped too)
:: docker stop tradex-kafka >nul 2>&1

echo ==========================================
echo   All TradeSky services stopped cleanly!
echo ==========================================
pause