package com.cardiocare.ai;

import java.time.Instant;

public record AiRevisionDetalle(
        Long id,
        Long episodeId,
        String decision,
        String comment,
        String reviewedBy,
        Instant reviewedAt) {
}
