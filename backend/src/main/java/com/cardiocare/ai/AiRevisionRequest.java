package com.cardiocare.ai;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AiRevisionRequest(
        @NotNull AiReviewDecision decision,
        @Size(max = 500) String comment) {
}
