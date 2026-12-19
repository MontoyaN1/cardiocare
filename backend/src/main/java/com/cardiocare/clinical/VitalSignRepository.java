package com.cardiocare.clinical;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VitalSignRepository extends JpaRepository<VitalSignRecord, Long> {

    @Query("SELECT v FROM VitalSignRecord v WHERE (:episodeId IS NULL OR v.episode.id = :episodeId)")
    Page<VitalSignRecord> search(@Param("episodeId") Long episodeId, Pageable pageable);

    /** Solo registros vigentes (no anulados): lo que alimenta tendencias e IA. */
    @Query("SELECT v FROM VitalSignRecord v WHERE v.episode.id = :episodeId AND v.annulledAt IS NULL")
    Page<VitalSignRecord> searchValid(@Param("episodeId") Long episodeId, Pageable pageable);
}
