package com.cardiocare.episodes;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

public record EpisodeCreateRequest(
        @NotNull Long patientId,
        @NotNull Instant admissionDate) {
}
