package com.cardiocare.clinical;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record NoteCreateRequest(@NotNull Long episodeId, @NotBlank String content) {
}
