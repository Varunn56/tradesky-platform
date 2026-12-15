package com.trading.api_gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.factory.AbstractGatewayFilterFactory;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;

@Component
public class JwtAuthFilter extends AbstractGatewayFilterFactory<JwtAuthFilter.Config> {

    private static final String DEFAULT_USER_ID = "2b21bfbe-cff2-4de7-bf40-41331f1b7726";

    public JwtAuthFilter() {
        super(Config.class);
    }

    @Override
    public GatewayFilter apply(Config config) {
        return (exchange, chain) -> {
            ServerWebExchange mutatedExchange = exchange;
            if (!exchange.getRequest().getHeaders().containsHeader("X-User-Id")) {
                ServerHttpRequest mutatedRequest = exchange.getRequest().mutate()
                        .header("X-User-Id", DEFAULT_USER_ID)
                        .build();
                mutatedExchange = exchange.mutate().request(mutatedRequest).build();
            }
            return chain.filter(mutatedExchange);
        };
    }

    @Override
    @NonNull
    public String name() {
        return "JwtAuthFilter";
    }

    public static class Config {
    }
}