package com.cardiocare.patients;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    boolean existsByDocumentNumber(String documentNumber);

    @Query("""
            SELECT p FROM Patient p
            WHERE LOWER(CONCAT(p.firstName, ' ', p.lastName, ' ', p.documentNumber))
                  LIKE LOWER(CONCAT('%', :q, '%'))
            """)
    Page<Patient> search(@Param("q") String q, Pageable pageable);
}
