package com.trading.marketdataservice.controller;

import com.trading.marketdataservice.entity.Stock;
import com.trading.marketdataservice.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/market")
@RequiredArgsConstructor
public class StockSearchController {

    private final StockRepository stockRepository;

    @GetMapping("/search")
    public ResponseEntity<List<Stock>> searchStocks(
            @RequestParam(name = "q", defaultValue = "") String query,
            @RequestParam(name = "limit", defaultValue = "15") int limit) {

        String trimmed = query.trim();
        int safeLimit = Math.min(Math.max(limit, 1), 5000);

        if (trimmed.isEmpty()) {
            return ResponseEntity.ok(
                    stockRepository.findAll(PageRequest.of(0, safeLimit)).getContent()
            );
        }

        return ResponseEntity.ok(
                stockRepository.searchStocks(trimmed, PageRequest.of(0, safeLimit))
        );
    }
}