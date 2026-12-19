package com.cardiocare.clinical;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record NoteCorrectionRequest(
        @NotBlank @Size(max = 4000) String content,
        @NotBlank @Size(max = 500) String reason) {
}
