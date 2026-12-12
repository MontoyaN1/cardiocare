package com.cardiocare.episodes;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CareEpisodeRepository extends JpaRepository<CareEpisode, Long> {

    @Query("""
            SELECT e FROM CareEpisode e
            WHERE (:patientId IS NULL OR e.patient.id = :patientId)
              AND (:status IS NULL OR e.status = :status)
            """)
    Page<CareEpisode> search(@Param("patientId") Long patientId,
            @Param("status") String status, Pageable pageable);
}
