package com.cardiocare.patients;

import java.time.Instant;
import java.time.LocalDate;

public record PatientDetail(
        Long id,
        String documentType,
        String documentNumber,
        String firstName,
        String lastName,
        LocalDate birthDate,
        String sex,
        Instant createdAt) {

    static PatientDetail from(Patient patient) {
        return new PatientDetail(
                patient.getId(),
                patient.getDocumentType(),
                patient.getDocumentNumber(),
                patient.getFirstName(),
                patient.getLastName(),
                patient.getBirthDate(),
                patient.getSex(),
                patient.getCreatedAt());
    }
}
