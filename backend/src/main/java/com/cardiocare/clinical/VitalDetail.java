package com.cardiocare.clinical;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VitalDetail(
        Long id,
        Long episodeId,
        Long professionalId,
        BigDecimal systolicPressure,
        BigDecimal diastolicPressure,
        BigDecimal heartRate,
        BigDecimal respiratoryRate,
        BigDecimal oxygenSaturation,
        BigDecimal temperature,
        Instant recordedAt) {

    static VitalDetail from(VitalSignRecord record) {
        return new VitalDetail(
                record.getId(),
                record.getEpisode().getId(),
                record.getProfessionalId(),
                record.getSystolicPressure(),
                record.getDiastolicPressure(),
                record.getHeartRate(),
                record.getRespiratoryRate(),
                record.getOxygenSaturation(),
                record.getTemperature(),
                record.getRecordedAt());
    }
}
