package com.cardiocare.clinical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Versión previa de una nota de evolución, guardada antes de cada corrección. */
@Entity
@Table(name = "clinical_note_versions")
class ClinicalNoteVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "note_id", nullable = false, updatable = false)
    private Long noteId;

    @Column(nullable = false, updatable = false)
    private String content;

    @Column(name = "replaced_by", nullable = false, updatable = false)
    private Long replacedBy;

    @Column(name = "replaced_at", nullable = false, updatable = false)
    private Instant replacedAt = Instant.now();

    @Column(nullable = false, updatable = false)
    private String reason;

    protected ClinicalNoteVersion() {
    }

    ClinicalNoteVersion(ClinicalNote note, Long replacedBy, String reason) {
        this.noteId = note.getId();
        this.content = note.getContent();
        this.replacedBy = replacedBy;
        this.reason = reason;
    }
}
