package com.cardiocare.episodes;

import com.cardiocare.patients.Patient;
import java.time.Instant;
import java.time.LocalDate;

public record EpisodeDetail(
        Long id,
        Long patientId,
        String patientName,
        String patientDocument,
        LocalDate patientBirthDate,
        String patientSex,
        Instant admissionDate,
        Instant dischargeDate,
        String status,
        Instant createdAt) {

    public static EpisodeDetail from(CareEpisode episode) {
        Patient patient = episode.getPatient();
        return new EpisodeDetail(
                episode.getId(),
                patient.getId(),
                patient.getFirstName() + " " + patient.getLastName(),
                patient.getDocumentType() + " " + patient.getDocumentNumber(),
                patient.getBirthDate(),
                patient.getSex(),
                episode.getAdmissionDate(),
                episode.getDischargeDate(),
                episode.getStatus(),
                episode.getCreatedAt());
    }
}
