
package com.trading.ai_service.dto;

public record TradeAnalysisResponse(
        String symbol,
        double riskPerShare,
        double totalRisk,
        double riskPercentage,
        String riskLevel,
        double rewardPerShare,
        double totalReward,
        double riskRewardRatio,
        String explanation
) {
}
