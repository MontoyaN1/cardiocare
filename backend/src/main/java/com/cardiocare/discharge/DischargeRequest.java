package com.cardiocare.discharge;

import java.time.Instant;

/** Decisión de alta del médico; sin datos clínicos nuevos (regla dura 6). */
public record DischargeRequest(Instant dischargeDate, String instructions, String followUp) {

    public Instant dischargeDateOActual() {
        return dischargeDate != null ? dischargeDate : Instant.now();
    }
}
