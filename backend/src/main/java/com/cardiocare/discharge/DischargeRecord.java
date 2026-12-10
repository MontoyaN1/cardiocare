package com.cardiocare.discharge;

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
@Table(name = "discharge_records")
public class DischargeRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "episode_id", nullable = false)
    private CareEpisode episode;

    @Column(name = "authorized_by", nullable = false)
    private Long authorizedBy;

    @Column(name = "discharge_date", nullable = false)
    private Instant dischargeDate;

    @Column
    private String instructions;

    @Column(name = "follow_up")
    private String followUp;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected DischargeRecord() {
    }

    public DischargeRecord(CareEpisode episode, Long authorizedBy, Instant dischargeDate,
                           String instructions, String followUp) {
        this.episode = episode;
        this.authorizedBy = authorizedBy;
        this.dischargeDate = dischargeDate;
        this.instructions = instructions;
        this.followUp = followUp;
    }

    public Long getId() {
        return id;
    }

    public CareEpisode getEpisode() {
        return episode;
    }

    public Long getAuthorizedBy() {
        return authorizedBy;
    }

    public Instant getDischargeDate() {
        return dischargeDate;
    }

    public String getInstructions() {
        return instructions;
    }

    public String getFollowUp() {
        return followUp;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
