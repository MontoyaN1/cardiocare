package com.cardiocare.clinical;

import java.time.Instant;

public record NoteDetail(
        Long id,
        Long episodeId,
        Long professionalId,
        String content,
        Instant createdAt) {

    static NoteDetail from(ClinicalNote note) {
        return new NoteDetail(
                note.getId(),
                note.getEpisode().getId(),
                note.getProfessionalId(),
                note.getContent(),
                note.getCreatedAt());
    }
}
