package com.trading.orderservice.client;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

@Component
public class AiServiceClient {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public AiServiceClient(@Value("${ai.service.url:http://localhost:8085}") String aiServiceUrl,
                           ObjectMapper objectMapper) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(20));

        this.restClient = RestClient.builder()
                .baseUrl(aiServiceUrl)
                .requestFactory(factory)
                .build();
        this.objectMapper = objectMapper;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> analyzeTrade(String symbol,
                                            int quantity,
                                            double entryPrice,
                                            double stopLoss,
                                            double targetPrice) {
        Map<String, Object> payload = Map.of(
                "symbol", symbol,
                "quantity", quantity,
                "entryPrice", entryPrice,
                "stopLoss", stopLoss,
                "targetPrice", targetPrice
        );

        ResponseEntity<byte[]> response = restClient.post()
                .uri("/api/v1/ai/analyze-trade")
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.ALL)
                .body(payload)
                .retrieve()
                .toEntity(byte[].class);

        byte[] bodyBytes = response.getBody();
        if (bodyBytes == null || bodyBytes.length == 0) {
            return Map.of();
        }

        String rawBody = new String(bodyBytes, StandardCharsets.UTF_8);
        return objectMapper.readValue(rawBody, Map.class);
    }
}