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
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "vital_sign_records")
public class VitalSignRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "episode_id", nullable = false)
    private CareEpisode episode;

    @Column(name = "professional_id", nullable = false)
    private Long professionalId;

    @Column(name = "systolic_pressure", precision = 6, scale = 2)
    private BigDecimal systolicPressure;

    @Column(name = "diastolic_pressure", precision = 6, scale = 2)
    private BigDecimal diastolicPressure;

    @Column(name = "heart_rate", precision = 6, scale = 2)
    private BigDecimal heartRate;

    @Column(name = "respiratory_rate", precision = 6, scale = 2)
    private BigDecimal respiratoryRate;

    @Column(name = "oxygen_saturation", precision = 5, scale = 2)
    private BigDecimal oxygenSaturation;

    @Column(precision = 4, scale = 2)
    private BigDecimal temperature;

    @Column(name = "recorded_at", nullable = false, updatable = false)
    private Instant recordedAt = Instant.now();

    protected VitalSignRecord() {
    }

    public VitalSignRecord(CareEpisode episode, Long professionalId,
            BigDecimal systolicPressure, BigDecimal diastolicPressure, BigDecimal heartRate,
            BigDecimal respiratoryRate, BigDecimal oxygenSaturation, BigDecimal temperature) {
        this.episode = episode;
        this.professionalId = professionalId;
        this.systolicPressure = systolicPressure;
        this.diastolicPressure = diastolicPressure;
        this.heartRate = heartRate;
        this.respiratoryRate = respiratoryRate;
        this.oxygenSaturation = oxygenSaturation;
        this.temperature = temperature;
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

    public BigDecimal getSystolicPressure() {
        return systolicPressure;
    }

    public BigDecimal getDiastolicPressure() {
        return diastolicPressure;
    }

    public BigDecimal getHeartRate() {
        return heartRate;
    }

    public BigDecimal getRespiratoryRate() {
        return respiratoryRate;
    }

    public BigDecimal getOxygenSaturation() {
        return oxygenSaturation;
    }

    public BigDecimal getTemperature() {
        return temperature;
    }

    public Instant getRecordedAt() {
        return recordedAt;
    }
}
