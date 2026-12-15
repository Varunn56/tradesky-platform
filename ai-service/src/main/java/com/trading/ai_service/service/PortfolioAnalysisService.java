
package com.trading.ai_service.service;

import com.trading.ai_service.dto.PortfolioRequest;
import com.trading.ai_service.dto.PortfolioResponse;
import com.trading.ai_service.dto.TradeRequest;
import com.trading.ai_service.dto.StockRiskBreakdown;
import com.trading.ai_service.dto.StockExposureBreakdown;
import com.trading.ai_service.dto.OllamaResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class PortfolioAnalysisService {

    private final RestClient ollamaRestClient;

    @Value("${ollama.model}")
    private String model;

    public PortfolioAnalysisService(RestClient ollamaRestClient) {
        this.ollamaRestClient = ollamaRestClient;
    }

    public PortfolioResponse analyzePortfolio(PortfolioRequest request) {

        if (request.portfolioValue() <= 0
                || request.trades() == null
                || request.trades().isEmpty()) {
            throw new IllegalArgumentException("Invalid portfolio details");
        }

        double totalInvested = 0;
        double totalRisk = 0;

        String highestRiskStock = "";
        double highestRisk = -1;

        String highestExposureStock = "";
        double highestExposure = -1;

        Map<String, Double> stockRiskMap = new LinkedHashMap<>();
        Map<String, Double> stockInvestmentMap = new LinkedHashMap<>();

        // Calculate portfolio values
        for (TradeRequest trade : request.trades()) {

            if (trade.symbol() == null || trade.symbol().isBlank()
                    || trade.quantity() <= 0
                    || trade.entryPrice() <= 0
                    || trade.stopLoss() <= 0
                    || trade.stopLoss() >= trade.entryPrice()
                    || trade.targetPrice() <= trade.entryPrice()) {

                throw new IllegalArgumentException("Invalid trade details");
            }

            double invested =
                    trade.entryPrice() * trade.quantity();

            double risk =
                    (trade.entryPrice() - trade.stopLoss())
                            * trade.quantity();

            totalInvested += invested;
            totalRisk += risk;

            stockRiskMap.merge(trade.symbol(), risk, Double::sum);
            stockInvestmentMap.merge(trade.symbol(), invested, Double::sum);
        }

        // Highest risk stock
        for (Map.Entry<String, Double> entry : stockRiskMap.entrySet()) {

            if (entry.getValue() > highestRisk) {
                highestRisk = entry.getValue();
                highestRiskStock = entry.getKey();
            }
        }

        // Highest exposure stock
        for (Map.Entry<String, Double> entry : stockInvestmentMap.entrySet()) {

            if (entry.getValue() > highestExposure) {
                highestExposure = entry.getValue();
                highestExposureStock = entry.getKey();
            }
        }

        double portfolioRiskPercentage =
                Math.round((totalRisk / request.portfolioValue()) * 10000.0) / 100.0;

        String riskLevel;

        if (portfolioRiskPercentage <= 2) {
            riskLevel = "LOW";
        } else if (portfolioRiskPercentage <= 5) {
            riskLevel = "MODERATE";
        } else {
            riskLevel = "HIGH";
        }

        // Stock-wise risk breakdown
        List<StockRiskBreakdown> stockRiskBreakdown = new ArrayList<>();

        for (Map.Entry<String, Double> entry : stockRiskMap.entrySet()) {

            double contributionPercentage =
                    (entry.getValue() / totalRisk) * 100;

            contributionPercentage =
                    Math.round(contributionPercentage * 100.0) / 100.0;

            stockRiskBreakdown.add(
                    new StockRiskBreakdown(
                            entry.getKey(),
                            entry.getValue(),
                            contributionPercentage
                    )
            );
        }

        // Stock-wise exposure breakdown
        List<StockExposureBreakdown> stockExposureBreakdown = new ArrayList<>();

        for (Map.Entry<String, Double> entry : stockInvestmentMap.entrySet()) {

            double exposurePercentage =
                    (entry.getValue() / totalInvested) * 100;

            exposurePercentage =
                    Math.round(exposurePercentage * 100.0) / 100.0;

            stockExposureBreakdown.add(
                    new StockExposureBreakdown(
                            entry.getKey(),
                            entry.getValue(),
                            exposurePercentage
                    )
            );
        }

        // AI Prompt
        String prompt = """
                You are a portfolio diversification analysis assistant.

                Analyze the following portfolio in simple English.

                Portfolio Value: %.2f INR
                Total Invested: %.2f INR
                Total Risk: %.2f INR
                Portfolio Risk Percentage: %.2f%%
                Risk Level: %s

                Highest Risk Stock: %s
                Highest Exposure Stock: %s

                Stock-wise Investment Exposure:
                %s

                Stock-wise Risk Breakdown:
                %s

                Explain:
                1. How investment is distributed among stocks.
                2. Which stock has the highest investment exposure.
                3. Whether investment is concentrated in one stock.
                4. Overall portfolio diversification observations.

                Use 4-5 simple sentences.
                All monetary values are in Indian Rupees.
                Base your explanation only on the supplied data.
                Do not assume sector diversification or stock correlation.
                Do not predict stock prices or recommend buying or selling.
                """.formatted(
                request.portfolioValue(),
                totalInvested,
                totalRisk,
                portfolioRiskPercentage,
                riskLevel,
                highestRiskStock,
                highestExposureStock,
                stockExposureBreakdown,
                stockRiskBreakdown
        );

        // Ollama AI Call
        OllamaResponse response = ollamaRestClient.post()
                .uri("/api/chat")
                .body(Map.of(
                        "model", model,
                        "messages", List.of(
                                Map.of(
                                        "role", "user",
                                        "content", prompt
                                )
                        ),
                        "stream", false
                ))
                .retrieve()
                .body(OllamaResponse.class);

        if (response == null || response.message() == null
                || response.message().content() == null) {
            throw new IllegalStateException("Empty response from Ollama");
        }

        String aiExplanation = response.message().content();

        return new PortfolioResponse(
                request.portfolioValue(),
                totalInvested,
                totalRisk,
                portfolioRiskPercentage,
                riskLevel,
                highestRiskStock,
                stockRiskBreakdown,
                stockExposureBreakdown,
                aiExplanation
        );
    }
}
