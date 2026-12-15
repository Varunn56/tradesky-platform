# TradeSky — Event-Driven Stock Trading Platform

TradeSky is a microservices-based stock trading platform built with **Java 21**, **Spring Boot**, **Apache Kafka**, **MySQL**, and a clean white-themed frontend interface featuring live market updates, interactive candlestick charts, and trade risk analysis.

## Architecture & Microservices

* **API Gateway (`api-gateway` — Port `8080`):** Central entry point routing client requests and handling JWT authentication.
* **User Service (`user-service` — Port `8081`):** User registration, authentication, profile management, and wallet balance operations backed by MySQL.
* **Market Data Service (`market-data-service`):** Stock quotes, watchlist updates, and live market feed support.
* **Order Service (`order-service`):** Order placement, validation (`BUY` / `SELL`), and event publishing to Apache Kafka.
* **Portfolio Service (`portfolio-service`):** Holdings, positions, and P&L tracking synchronized with order events.
* **AI Analyzer Service (`ai-service` — Port `8085`):** Trade risk evaluation (`POST /api/v1/ai/analyze-trade`) and health checks (`GET /health`).
* **Notification Service (`notification-service`):** Event-driven notifications triggered by platform activity.
* **Frontend (`frontend/` — Port `5500`):** Light-mode trader dashboard with NIFTY 50 & SENSEX live ticker (`localStorage` persistence), watchlist search, candlestick chart, order ticket, portfolio view, AI analyzer, and funds tab.

## Tech Stack

* **Backend:** Java 21, Spring Boot, Spring Security, Spring Data JPA / Hibernate, Maven
* **Messaging & Storage:** Apache Kafka (`tradex-kafka` on port `9092`), MySQL
* **Frontend:** HTML5, CSS3, JavaScript, Lightweight Charts
* **Tooling & Automation:** Docker, Windows batch launch/stop scripts, Git & GitHub

## Quick Start (Windows)

### Prerequisites
* **Docker Desktop** running with the `tradex-kafka` container (`apache/kafka:3.7.0` on port `9092`)
* **MySQL** service running locally
* **Java 21**, **Maven**, and **Python** (for the local static HTTP server) installed

### One-Click Start & Stop
From the project root (`Stock-Trading_App`):

* **Start all services and open the UI:** Double-click `start-tradesky.bat`
* **Stop running TradeSky service windows:** Double-click `stop-tradesky.bat`

## Project Structure

```text
Stock-Trading_App/
├── api-gateway/
├── user-service/
├── market-data-service/
├── order-service/
├── portfolio-service/
├── ai-service/
├── notification-service/
├── frontend/
│   ├── index.html
│   ├── app.js
│   ├── style.css
│   └── logo.png
├── start-tradesky.bat
├── stop-tradesky.bat
└── README.md
