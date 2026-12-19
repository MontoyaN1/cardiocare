package com.cardiocare.tasks;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record TaskEditRequest(
        @NotBlank @Size(max = 150) String title,
        String description,
        @Size(max = 4000) String instructions,
        @Size(max = 4000) String precautions,
        @Size(max = 4000) String relevantInfo,
        Instant dueDate) {
}
