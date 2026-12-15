package com.trading.portfolioservice.service;

import com.trading.portfolioservice.entity.Holding;
import com.trading.portfolioservice.repository.HoldingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;

@Service
@Slf4j
@RequiredArgsConstructor
public class PortfolioEventConsumer {

    private final HoldingRepository holdingRepository;

    @KafkaListener(topics = "order.executed")
    public void consumeOrderExecuted(@Payload Map<String, Object> payload) {
        log.info("Received order.executed payload: {}", payload);
        try {
            Object rawUserId = payload.get("userId");
            Object rawSymbol = payload.get("symbol");
            Object rawType = payload.get("type") != null ? payload.get("type") : payload.get("orderType");
            Object rawQty = payload.get("quantity");
            Object rawPrice = payload.get("price") != null ? payload.get("price") : payload.get("executedPrice");

            if (rawUserId == null || rawSymbol == null || rawType == null || rawQty == null || rawPrice == null) {
                log.error("Missing required fields in order.executed payload: {}", payload);
                return;
            }

            String userId = rawUserId.toString();
            String symbol = rawSymbol.toString();
            String type = rawType.toString();
            int quantity = Integer.parseInt(rawQty.toString());
            BigDecimal price = new BigDecimal(rawPrice.toString());

            log.info("Updating portfolio - user: {}, {} x {} at {}", userId, symbol, quantity, price);

            if ("BUY".equalsIgnoreCase(type)) {
                addHolding(userId, symbol, quantity, price);
            } else if ("SELL".equalsIgnoreCase(type)) {
                removeHolding(userId, symbol, quantity);
            } else {
                log.warn("Unhandled order type: {}", type);
            }
        } catch (Exception e) {
            log.error("Error updating portfolio for payload {}", payload, e);
        }
    }

    private void addHolding(String userId, String symbol, int quantity, BigDecimal price) {
        Holding holding = holdingRepository.findByUserIdAndSymbol(userId, symbol).orElse(null);

        if (holding == null) {
            holding = new Holding();
            holding.setUserId(userId);
            holding.setSymbol(symbol);
            holding.setCompanyName(symbol);
            holding.setQuantity(quantity);
            holding.setAverageBuyPrice(price);
            holding.setTotalInvested(price.multiply(BigDecimal.valueOf(quantity)));
        } else {
            int newQuantity = holding.getQuantity() + quantity;
            BigDecimal addedInvested = price.multiply(BigDecimal.valueOf(quantity));
            BigDecimal newInvested = holding.getTotalInvested().add(addedInvested);
            BigDecimal newAvgPrice = newInvested.divide(
                    BigDecimal.valueOf(newQuantity), 2, RoundingMode.HALF_UP);

            holding.setQuantity(newQuantity);
            holding.setTotalInvested(newInvested);
            holding.setAverageBuyPrice(newAvgPrice);
        }

        holdingRepository.save(holding);
        log.info("Holding updated: {} {} shares of {}", userId, holding.getQuantity(), symbol);
    }

    private void removeHolding(String userId, String symbol, int quantity) {
        Holding holding = holdingRepository.findByUserIdAndSymbol(userId, symbol)
                .orElseThrow(() -> new RuntimeException("Holding not found: " + symbol));

        if (holding.getQuantity() < quantity) {
            throw new RuntimeException("Insufficient shares to sell");
        }

        int newQuantity = holding.getQuantity() - quantity;

        if (newQuantity == 0) {
            holdingRepository.delete(holding);
            log.info("Holding removed: {} sold all {} shares", userId, symbol);
        } else {
            BigDecimal newInvested = holding.getAverageBuyPrice().multiply(BigDecimal.valueOf(newQuantity));
            holding.setQuantity(newQuantity);
            holding.setTotalInvested(newInvested);
            holdingRepository.save(holding);
            log.info("Holding reduced: {} now has {} shares of {}", userId, newQuantity, symbol);
        }
    }
}