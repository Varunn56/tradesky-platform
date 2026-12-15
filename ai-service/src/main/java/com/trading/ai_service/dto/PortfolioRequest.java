package com.trading.ai_service.dto;

import java.util.List;

public record PortfolioRequest(
        double portfolioValue,
        List<TradeRequest> trades
) {
}