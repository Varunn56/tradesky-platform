package com.trading.marketdataservice.loader;

import com.trading.marketdataservice.entity.Stock;
import com.trading.marketdataservice.repository.StockRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

@Component
@Slf4j
@RequiredArgsConstructor
public class NseCsvLoader implements CommandLineRunner {

    private final StockRepository stockRepository;

    @Override
    public void run(String... args) {
        if (stockRepository.count() > 100) {
            log.info("NSE stocks already loaded in DB ({} records). Skipping CSV import.", stockRepository.count());
            return;
        }

        ClassPathResource resource = new ClassPathResource("EQUITY_L.csv");
        if (!resource.exists()) {
            log.warn("EQUITY_L.csv not found in classpath (src/main/resources).");
            return;
        }

        List<Stock> batch = new ArrayList<>(500);
        int totalSaved = 0;

        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {

            String line;
            boolean isHeader = true;

            while ((line = br.readLine()) != null) {
                if (isHeader) {
                    isHeader = false;
                    continue;
                }
                if (line.isBlank()) continue;

                List<String> cols = parseCsvLine(line);
                if (cols.size() < 2) continue;

                String symbol = cols.get(0).trim().toUpperCase();
                String companyName = cols.get(1).trim();
                if (symbol.isEmpty() || companyName.isEmpty()) continue;

                BigDecimal defaultPrice = BigDecimal.valueOf(
                        100 + Math.abs(symbol.hashCode() % 2900) + ((Math.abs(symbol.hashCode()) % 100) / 100.0)
                ).setScale(2, RoundingMode.HALF_UP);

                Stock stock = new Stock(
                        symbol,
                        companyName,
                        defaultPrice,
                        "NSE",
                        "INR",
                        true
                );

                batch.add(stock);

                if (batch.size() == 500) {
                    stockRepository.saveAll(batch);
                    totalSaved += batch.size();
                    batch.clear();
                }
            }

            if (!batch.isEmpty()) {
                stockRepository.saveAll(batch);
                totalSaved += batch.size();
            }

            log.info("Successfully loaded {} NSE equity records from EQUITY_L.csv", totalSaved);
        } catch (Exception e) {
            log.error("Failed to load EQUITY_L.csv: {}", e.getMessage(), e);
        }
    }

    private List<String> parseCsvLine(String line) {
        List<String> values = new ArrayList<>();
        StringBuilder sb = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                inQuotes = !inQuotes;
            } else if (c == ',' && !inQuotes) {
                values.add(sb.toString());
                sb.setLength(0);
            } else {
                sb.append(c);
            }
        }
        values.add(sb.toString());
        return values;
    }
}