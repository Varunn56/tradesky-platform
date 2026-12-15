@echo off
title TradeSky - One-Click Launcher
echo ==========================================
echo   Starting TradeSky Platform...
echo ==========================================

:: 1. Start Docker Kafka container (if stopped)
echo [1/4] Starting Kafka container...
docker start tradex-kafka >nul 2>&1

:: Wait 4 seconds for Kafka to initialize
timeout /t 4 /nobreak >nul

:: 2. Start Backend Microservices (adjust folder names if any differ)
echo [2/4] Starting Spring Boot Microservices...
for %%S in (api-gateway user-service market-data-service order-service portfolio-service ai-service notification-service) do (
    if exist "%%S\pom.xml" (
        echo   - Launching %%S...
        start "TradeSky - %%S" cmd /k "cd /d %%S && mvn spring-boot:run"
        timeout /t 3 /nobreak >nul
    )
)

:: 3. Wait a bit for services to boot up
echo [3/4] Waiting for services to come online...
timeout /t 10 /nobreak >nul

:: 4. Start lightweight local HTTP server for frontend & open browser
echo [4/4] Opening TradeSky Frontend...
start "TradeSky - Frontend" cmd /k "cd /d frontend && python -m http.server 5500"
timeout /t 2 /nobreak >nul
start http://localhost:5500

echo ==========================================
echo   TradeSky is up and running!
echo ==========================================
pause