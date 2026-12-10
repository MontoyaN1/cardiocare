package com.cardiocare.handovers;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record HandoverCreateRequest(
        @NotNull Long episodeId,
        @NotBlank String situation,
        @NotBlank String background,
        @NotBlank String assessment,
        @NotBlank String recommendation) {
}
