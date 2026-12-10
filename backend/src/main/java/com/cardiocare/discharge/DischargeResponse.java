package com.cardiocare.discharge;

import java.time.Instant;

public record DischargeResponse(
        Long id,
        Long episodeId,
        Long authorizedBy,
        String authorizedByName,
        Instant dischargeDate,
        String instructions,
        String followUp) {
}
