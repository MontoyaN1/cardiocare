package com.cardiocare.shifts;

import jakarta.validation.constraints.NotNull;

public record AssignmentCreateRequest(@NotNull Long userId) {
}
