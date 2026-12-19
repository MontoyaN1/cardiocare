package com.cardiocare.clinical;

import com.cardiocare.users.User;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record NoteDetail(
        Long id,
        Long episodeId,
        Long professionalId,
        String professionalName,
        List<String> professionalRoles,
        String content,
        Instant createdAt,
        Instant correctedAt,
        String correctionReason,
        Instant annulledAt,
        String annulReason) {

    static NoteDetail from(ClinicalNote note, User professional) {
        return new NoteDetail(
                note.getId(),
                note.getEpisode().getId(),
                note.getProfessionalId(),
                Professionals.name(professional),
                Professionals.roles(professional),
                note.getContent(),
                note.getCreatedAt(),
                note.getCorrectedAt(),
                note.getCorrectionReason(),
                note.getAnnulledAt(),
                note.getAnnulReason());
    }
}
