
package com.trading.ai_service.dto;

public record StockExposureBreakdown(
        String symbol,
        double investedAmount,
        double exposurePercentage
) {
}

