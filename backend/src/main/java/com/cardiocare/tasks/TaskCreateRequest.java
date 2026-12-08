package com.cardiocare.tasks;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record TaskCreateRequest(
        @NotNull Long episodeId,
        @NotBlank @Size(max = 150) String title,
        String description,
        Instant dueDate) {
}
