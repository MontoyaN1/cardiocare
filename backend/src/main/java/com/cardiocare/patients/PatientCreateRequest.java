package com.cardiocare.patients;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record PatientCreateRequest(
        @NotBlank @Size(max = 20) String documentType,
        @NotBlank @Size(max = 30) String documentNumber,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        LocalDate birthDate,
        @Size(max = 20) String sex) {
}
