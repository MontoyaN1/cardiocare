package com.cardiocare.episodes;

import java.time.Instant;

public record EpisodeDetail(
        Long id,
        Long patientId,
        Instant admissionDate,
        Instant dischargeDate,
        String status,
        Instant createdAt) {

    static EpisodeDetail from(CareEpisode episode) {
        return new EpisodeDetail(
                episode.getId(),
                episode.getPatient().getId(),
                episode.getAdmissionDate(),
                episode.getDischargeDate(),
                episode.getStatus(),
                episode.getCreatedAt());
    }
}
