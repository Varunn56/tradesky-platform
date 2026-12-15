
package com.trading.ai_service.dto;

import java.util.List;

public record PortfolioResponse(
        double portfolioValue,
        double totalInvested,
        double totalRisk,
        double portfolioRiskPercentage,
        String riskLevel,
        String highestRiskStock,
        List<StockRiskBreakdown> stockRiskBreakdown,
        List<StockExposureBreakdown> stockExposureBreakdown,
        String aiExplanation
) {
}
