package com.cardiocare.clinical;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NoteRepository extends JpaRepository<ClinicalNote, Long> {

    @Query("SELECT n FROM ClinicalNote n WHERE (:episodeId IS NULL OR n.episode.id = :episodeId)")
    Page<ClinicalNote> search(@Param("episodeId") Long episodeId, Pageable pageable);

    /** Solo notas vigentes (no anuladas): lo que alimenta la IA. */
    @Query("SELECT n FROM ClinicalNote n WHERE n.episode.id = :episodeId AND n.annulledAt IS NULL")
    Page<ClinicalNote> searchValid(@Param("episodeId") Long episodeId, Pageable pageable);
}
