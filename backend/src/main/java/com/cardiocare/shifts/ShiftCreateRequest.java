package com.cardiocare.shifts;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record ShiftCreateRequest(
        @NotBlank @Size(max = 80) String name,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt) {

    @AssertTrue(message = "endsAt debe ser posterior a startsAt")
    public boolean isHorarioCoherente() {
        return startsAt == null || endsAt == null || endsAt.isAfter(startsAt);
    }
}
