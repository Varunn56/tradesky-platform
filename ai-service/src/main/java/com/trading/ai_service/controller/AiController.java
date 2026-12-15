
package com.trading.ai_service.controller;

import com.trading.ai_service.dto.TradeRequest;
import com.trading.ai_service.dto.TradeAnalysisResponse;
import com.trading.ai_service.dto.PortfolioRequest;
import com.trading.ai_service.dto.PortfolioResponse;

import com.trading.ai_service.service.TradeAnalysisService;
import com.trading.ai_service.service.PortfolioAnalysisService;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {

    private final TradeAnalysisService tradeAnalysisService;
    private final PortfolioAnalysisService portfolioAnalysisService;

    public AiController(
            TradeAnalysisService tradeAnalysisService,
            PortfolioAnalysisService portfolioAnalysisService) {

        this.tradeAnalysisService = tradeAnalysisService;
        this.portfolioAnalysisService = portfolioAnalysisService;
    }

    @GetMapping("/health")
    public String health() {
        return "AI Service is running!";
    }

    @PostMapping("/analyze-trade")
    public TradeAnalysisResponse analyzeTrade(
            @RequestBody TradeRequest request) {

        return tradeAnalysisService.analyzeTrade(request);
    }

    @PostMapping("/analyze-portfolio")
    public PortfolioResponse analyzePortfolio(
            @RequestBody PortfolioRequest request) {

        return portfolioAnalysisService.analyzePortfolio(request);
    }
}
