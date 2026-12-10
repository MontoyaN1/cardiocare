package com.cardiocare.patients;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PatientService {

    private final PatientRepository patients;
    private final AuditService audit;

    PatientService(PatientRepository patients, AuditService audit) {
        this.patients = patients;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    PageResponse<PatientDetail> search(String q, int page, int size) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by("id"));
        // Sin ":q IS NULL" en JPQL: con null PG no infiere el tipo y falla lower(bytea)
        String term = (q == null || q.isBlank()) ? null : q;
        Page<Patient> result = (term == null) ? patients.findAll(pageable) : patients.search(term, pageable);
        return PageResponse.from(result, PatientDetail::from);
    }

    @Transactional(readOnly = true)
    PatientDetail detail(Long id) {
        return patients.findById(id).map(PatientDetail::from)
                .orElseThrow(() -> new NotFoundException("paciente no encontrado: " + id));
    }

    @Transactional
    PatientDetail create(PatientCreateRequest request, String username) {
        if (patients.existsByDocumentNumber(request.documentNumber())) {
            throw new ConflictException("documento ya registrado: " + request.documentNumber());
        }
        Patient saved = patients.save(new Patient(
                request.documentType(),
                request.documentNumber(),
                request.firstName(),
                request.lastName(),
                request.birthDate(),
                request.sex()));
        audit.record(username, "PATIENT_CREATED", "Patient", saved.getId());
        return PatientDetail.from(saved);
    }
}
