package com.cardiocare.handovers;

import jakarta.validation.constraints.NotNull;

public record HandoverConfirmRequest(@NotNull Long receivedBy) {
}
