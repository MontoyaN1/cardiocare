package com.cardiocare.clinical;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AnnulRequest(@NotBlank @Size(max = 500) String reason) {
}
