
package com.trading.ai_service.dto;

public record TradeRequest(
        String symbol,
        int quantity,
        double entryPrice,
        double stopLoss,
        double targetPrice
) {
}
