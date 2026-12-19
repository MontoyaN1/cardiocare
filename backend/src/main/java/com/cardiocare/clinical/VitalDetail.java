package com.cardiocare.clinical;

import com.cardiocare.users.User;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VitalDetail(
        Long id,
        Long episodeId,
        Long professionalId,
        String professionalName,
        List<String> professionalRoles,
        BigDecimal systolicPressure,
        BigDecimal diastolicPressure,
        BigDecimal heartRate,
        BigDecimal respiratoryRate,
        BigDecimal oxygenSaturation,
        BigDecimal temperature,
        Instant recordedAt,
        Instant correctedAt,
        String correctionReason,
        Instant annulledAt,
        String annulReason) {

    static VitalDetail from(VitalSignRecord record, User professional) {
        return new VitalDetail(
                record.getId(),
                record.getEpisode().getId(),
                record.getProfessionalId(),
                Professionals.name(professional),
                Professionals.roles(professional),
                record.getSystolicPressure(),
                record.getDiastolicPressure(),
                record.getHeartRate(),
                record.getRespiratoryRate(),
                record.getOxygenSaturation(),
                record.getTemperature(),
                record.getRecordedAt(),
                record.getCorrectedAt(),
                record.getCorrectionReason(),
                record.getAnnulledAt(),
                record.getAnnulReason());
    }
}
