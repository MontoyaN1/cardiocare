package com.cardiocare.clinical;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

/** Versión previa de un registro de signos vitales, guardada antes de cada corrección. */
@Entity
@Table(name = "vital_sign_record_versions")
class VitalSignRecordVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "record_id", nullable = false, updatable = false)
    private Long recordId;

    @Column(name = "systolic_pressure", precision = 6, scale = 2, updatable = false)
    private BigDecimal systolicPressure;

    @Column(name = "diastolic_pressure", precision = 6, scale = 2, updatable = false)
    private BigDecimal diastolicPressure;

    @Column(name = "heart_rate", precision = 6, scale = 2, updatable = false)
    private BigDecimal heartRate;

    @Column(name = "respiratory_rate", precision = 6, scale = 2, updatable = false)
    private BigDecimal respiratoryRate;

    @Column(name = "oxygen_saturation", precision = 5, scale = 2, updatable = false)
    private BigDecimal oxygenSaturation;

    @Column(precision = 4, scale = 2, updatable = false)
    private BigDecimal temperature;

    @Column(name = "replaced_by", nullable = false, updatable = false)
    private Long replacedBy;

    @Column(name = "replaced_at", nullable = false, updatable = false)
    private Instant replacedAt = Instant.now();

    @Column(nullable = false, updatable = false)
    private String reason;

    protected VitalSignRecordVersion() {
    }

    VitalSignRecordVersion(VitalSignRecord record, Long replacedBy, String reason) {
        this.recordId = record.getId();
        this.systolicPressure = record.getSystolicPressure();
        this.diastolicPressure = record.getDiastolicPressure();
        this.heartRate = record.getHeartRate();
        this.respiratoryRate = record.getRespiratoryRate();
        this.oxygenSaturation = record.getOxygenSaturation();
        this.temperature = record.getTemperature();
        this.replacedBy = replacedBy;
        this.reason = reason;
    }
}
