package com.trading.ai_service.dto;

public record StockRiskBreakdown(
        String symbol,
        double totalRisk,
        double riskContributionPercentage
) {
}
