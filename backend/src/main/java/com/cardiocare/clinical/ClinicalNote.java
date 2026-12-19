package com.cardiocare.clinical;

import com.cardiocare.episodes.CareEpisode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "clinical_notes")
public class ClinicalNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "episode_id", nullable = false)
    private CareEpisode episode;

    @Column(name = "professional_id", nullable = false)
    private Long professionalId;

    @Column(nullable = false)
    private String content;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "corrected_at")
    private Instant correctedAt;

    @Column(name = "corrected_by")
    private Long correctedBy;

    @Column(name = "correction_reason")
    private String correctionReason;

    @Column(name = "annulled_at")
    private Instant annulledAt;

    @Column(name = "annulled_by")
    private Long annulledBy;

    @Column(name = "annul_reason")
    private String annulReason;

    protected ClinicalNote() {
    }

    public void correct(String content, Long userId, String reason, Instant at) {
        this.content = content;
        this.correctedBy = userId;
        this.correctionReason = reason;
        this.correctedAt = at;
    }

    public void annul(Long userId, String reason, Instant at) {
        this.annulledBy = userId;
        this.annulReason = reason;
        this.annulledAt = at;
    }

    public boolean isAnnulled() {
        return annulledAt != null;
    }

    public Instant getCorrectedAt() {
        return correctedAt;
    }

    public String getCorrectionReason() {
        return correctionReason;
    }

    public Instant getAnnulledAt() {
        return annulledAt;
    }

    public String getAnnulReason() {
        return annulReason;
    }

    public ClinicalNote(CareEpisode episode, Long professionalId, String content) {
        this.episode = episode;
        this.professionalId = professionalId;
        this.content = content;
    }

    public Long getId() {
        return id;
    }

    public CareEpisode getEpisode() {
        return episode;
    }

    public Long getProfessionalId() {
        return professionalId;
    }

    public String getContent() {
        return content;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
