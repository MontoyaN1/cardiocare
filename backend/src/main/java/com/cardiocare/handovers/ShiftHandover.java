package com.cardiocare.handovers;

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
@Table(name = "shift_handovers")
public class ShiftHandover {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "episode_id", nullable = false)
    private CareEpisode episode;

    @Column(name = "delivered_by", nullable = false)
    private Long deliveredBy;

    @Column(name = "received_by")
    private Long receivedBy;

    @Column(nullable = false)
    private String situation;

    @Column(nullable = false)
    private String background;

    @Column(nullable = false)
    private String assessment;

    @Column(nullable = false)
    private String recommendation;

    @Column(name = "delivered_at", nullable = false, updatable = false)
    private Instant deliveredAt = Instant.now();

    @Column(name = "received_at")
    private Instant receivedAt;

    protected ShiftHandover() {
    }

    public ShiftHandover(CareEpisode episode, Long deliveredBy,
            String situation, String background, String assessment, String recommendation) {
        this.episode = episode;
        this.deliveredBy = deliveredBy;
        this.situation = situation;
        this.background = background;
        this.assessment = assessment;
        this.recommendation = recommendation;
    }

    public Long getId() {
        return id;
    }

    public CareEpisode getEpisode() {
        return episode;
    }

    public Long getDeliveredBy() {
        return deliveredBy;
    }

    public Long getReceivedBy() {
        return receivedBy;
    }

    public String getSituation() {
        return situation;
    }

    public String getBackground() {
        return background;
    }

    public String getAssessment() {
        return assessment;
    }

    public String getRecommendation() {
        return recommendation;
    }

    public Instant getDeliveredAt() {
        return deliveredAt;
    }

    public Instant getReceivedAt() {
        return receivedAt;
    }

    void confirmar(Long receivedBy, Instant receivedAt) {
        this.receivedBy = receivedBy;
        this.receivedAt = receivedAt;
    }
}
