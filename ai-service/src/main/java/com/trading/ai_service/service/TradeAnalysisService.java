
package com.trading.ai_service.service;

import com.trading.ai_service.dto.TradeRequest;
import com.trading.ai_service.dto.TradeAnalysisResponse;
import com.trading.ai_service.dto.OllamaResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class TradeAnalysisService {

    private final RestClient ollamaRestClient;

    @Value("${ollama.model}")
    private String model;

    public TradeAnalysisService(RestClient ollamaRestClient) {
        this.ollamaRestClient = ollamaRestClient;
    }

    public TradeAnalysisResponse analyzeTrade(TradeRequest request) {

        if (request.symbol() == null || request.symbol().isBlank()
                || request.quantity() <= 0
                || request.entryPrice() <= 0
                || request.stopLoss() <= 0
                || request.targetPrice() <= request.entryPrice()
                || request.stopLoss() >= request.entryPrice()) {

            throw new IllegalArgumentException("Invalid trade details");
        }

        // Risk Calculation
        double riskPerShare =
                request.entryPrice() - request.stopLoss();

        double totalRisk =
                riskPerShare * request.quantity();

        double riskPercentage =
                (riskPerShare / request.entryPrice()) * 100;

        // Reward Calculation
        double rewardPerShare =
                request.targetPrice() - request.entryPrice();

        double totalReward =
                rewardPerShare * request.quantity();

        double riskRewardRatio =
                rewardPerShare / riskPerShare;

        // Risk Level
        String riskLevel;

        if (riskPercentage <= 2) {
            riskLevel = "LOW";
        } else if (riskPercentage <= 5) {
            riskLevel = "MODERATE";
        } else {
            riskLevel = "HIGH";
        }

        // AI Prompt
        String prompt = """
                You are a financial risk analysis assistant.
                Explain the following trade risk and reward in simple language.

                Symbol: %s
                Quantity: %d
                Entry Price: %.2f INR
                Stop Loss: %.2f INR
                Target Price: %.2f INR
                Risk Per Share: %.2f INR
                Total Risk: %.2f INR
                Reward Per Share: %.2f INR
                Total Reward: %.2f INR
                Risk Percentage: %.2f%%
                Risk Level: %s
                Risk Reward Ratio: 1:%.2f

                Explain the calculated risk and potential reward in 3-4 sentences.
                All monetary values are in Indian Rupees (INR).
                Do not predict stock prices or recommend buying or selling.
                """.formatted(
                request.symbol(),
                request.quantity(),
                request.entryPrice(),
                request.stopLoss(),
                request.targetPrice(),
                riskPerShare,
                totalRisk,
                rewardPerShare,
                totalReward,
                riskPercentage,
                riskLevel,
                riskRewardRatio
        );

        // Call Ollama AI
        OllamaResponse response = ollamaRestClient.post()
                .uri("/api/chat")
                .body(java.util.Map.of(
                        "model", model,
                        "messages", java.util.List.of(
                                java.util.Map.of(
                                        "role", "user",
                                        "content", prompt
                                )
                        ),
                        "stream", false
                ))
                .retrieve()
                .body(OllamaResponse.class);

        if (response == null || response.message() == null) {
            throw new IllegalStateException("Empty response from Ollama");
        }

        String explanation = response.message().content();

        // Final API Response
        return new TradeAnalysisResponse(
                request.symbol(),
                riskPerShare,
                totalRisk,
                riskPercentage,
                riskLevel,
                rewardPerShare,
                totalReward,
                riskRewardRatio,
                explanation
        );
    }
}
