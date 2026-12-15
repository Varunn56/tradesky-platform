package com.trading.marketdataservice.service;

import com.trading.marketdataservice.dto.StockPrice;
import com.trading.marketdataservice.entity.Stock;
import com.trading.marketdataservice.repository.StockRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Slf4j
@RequiredArgsConstructor

public class MarketDataService {

    private final StockRepository stockRepository;

    private final Random random = new Random();

    private final RedisTemplate<String, Object> redisTemplate;

    private static final String PRICE_KEY_PREFIX = "stock:price:";

    private final SimpMessagingTemplate messagingTemplate;

    private final KafkaTemplate<String, Object> kafkaTemplate;

    private static final String PRICE_UPDATED_TOPIC = "stock.price.updated";

    private final Map<String, StockPrice> stockPrices = new ConcurrentHashMap<>();

    @PostConstruct
    public void initializePrices() {
        log.info("Loading Stock Prices");

        List<Stock> stocks = stockRepository.findByActiveTrue();

        if (stocks.isEmpty()) {
            log.warn("No Stock found");
            return;
        }

        stocks.forEach(stock -> {
            StockPrice stockPrice = new StockPrice();
            stockPrice.setSymbol(stock.getSymbol().toUpperCase());
            stockPrice.setCompanyName(stock.getCompanyName());
            stockPrice.setPrice(stock.getInitialPrice());
            stockPrice.setOpen(stock.getInitialPrice());
            stockPrice.setHigh(stock.getInitialPrice());
            stockPrice.setLow(stock.getInitialPrice());
            stockPrice.setChange(BigDecimal.ZERO);
            stockPrice.setChangePercent(BigDecimal.ZERO);
            stockPrice.setVolume(0L);
            stockPrice.setTimestamp(LocalDateTime.now());

            stockPrices.put(stock.getSymbol().toUpperCase(), stockPrice);

            log.info("Loaded Stock : {} at {}", stock.getSymbol(), stock.getInitialPrice());
        });

        log.info("Initialized {} stocks", stockPrices.size());
    }

    @Scheduled(fixedRateString = "${market.price-update-interval}")
    public void updatePrices() {
        if (stockPrices.isEmpty()) {
            log.warn("No Stock found");
            return;
        }

        stockPrices.forEach((symbol, currentPrice) -> {
            BigDecimal oldPrice = currentPrice.getPrice();

            // 0.5 price movement
            double priceMovement = (random.nextDouble() - 0.5) * 0.5;

            BigDecimal priceChange = oldPrice.multiply(BigDecimal.valueOf(priceMovement / 100))
                    .setScale(2, RoundingMode.HALF_UP);

            BigDecimal newPrice = oldPrice.add(priceChange)
                    .setScale(2, RoundingMode.HALF_UP);

            // prevent negative prices
            if (newPrice.compareTo(BigDecimal.ONE) < 0) {
                newPrice = BigDecimal.ONE;
            }

            BigDecimal changeAmount = newPrice.subtract(currentPrice.getOpen())
                    .setScale(2, RoundingMode.HALF_UP);

            BigDecimal changePercent = changeAmount
                    .divide(currentPrice.getOpen(), 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .setScale(2, RoundingMode.HALF_UP);

            // update high/low
            BigDecimal newHigh = newPrice.compareTo(currentPrice.getHigh()) > 0
                    ? newPrice : currentPrice.getHigh();

            BigDecimal newLow = newPrice.compareTo(currentPrice.getLow()) < 0
                    ? newPrice : currentPrice.getLow();

            currentPrice.setPrice(newPrice);
            currentPrice.setChange(changeAmount);
            currentPrice.setChangePercent(changePercent);
            currentPrice.setHigh(newHigh);
            currentPrice.setLow(newLow);
            currentPrice.setTimestamp(LocalDateTime.now());

            // 1. cache in redis
            redisTemplate.opsForValue().set(PRICE_KEY_PREFIX + symbol, currentPrice);

            // 2. Broadcast via Websocket -> all clients
            messagingTemplate.convertAndSend("/topics/prices/" + symbol, currentPrice);

            // 3. publish to kafka
            Map<String, Object> priceUpdatedEvent = new HashMap<>();
            priceUpdatedEvent.put("symbol", symbol);
            priceUpdatedEvent.put("price", newPrice);
            priceUpdatedEvent.put("timestamp", LocalDateTime.now().toString());

           // kafkaTemplate.send(PRICE_UPDATED_TOPIC, symbol, priceUpdatedEvent);
        });

        log.debug("Prices updated for {} stocks", stockPrices.size());
    }

    public StockPrice getPrice(String symbol) {
        Object cached = redisTemplate.opsForValue().get(PRICE_KEY_PREFIX + symbol.toUpperCase());

        if (cached != null) {
            return (StockPrice) cached;
        }

        // Fallback
        StockPrice price = stockPrices.get(symbol.toUpperCase());

        if (price == null) {
            throw new RuntimeException("No Stock found for symbol " + symbol);
        }
        return price;
    }

    public List<StockPrice> getAllPrices() {
        return stockPrices.values().stream().toList();
    }

    public List<Stock> getAllStocks() {
        return stockRepository.findByActiveTrue();
    }
}