package com.cardiocare.episodes;

import com.cardiocare.patients.Patient;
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
@Table(name = "care_episodes")
public class CareEpisode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private Patient patient;

    @Column(name = "admission_date", nullable = false)
    private Instant admissionDate;

    @Column(name = "discharge_date")
    private Instant dischargeDate;

    @Column(nullable = false, length = 30)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected CareEpisode() {
    }

    public CareEpisode(Patient patient, Instant admissionDate) {
        this.patient = patient;
        this.admissionDate = admissionDate;
    }

    public Long getId() {
        return id;
    }

    public Patient getPatient() {
        return patient;
    }

    public Instant getAdmissionDate() {
        return admissionDate;
    }

    public Instant getDischargeDate() {
        return dischargeDate;
    }

    public String getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    /** Cierre del episodio por alta autorizada; único camino hacia CLOSED. */
    public void cerrar(Instant dischargeDate) {
        this.dischargeDate = dischargeDate;
        this.status = "CLOSED";
    }
}
