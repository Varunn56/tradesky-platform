
package com.trading.ai_service.dto;

public record OllamaResponse(
        String model,
        Message message,
        boolean done
) {
    public record Message(
            String role,
            String content
    ) {
    }
}
