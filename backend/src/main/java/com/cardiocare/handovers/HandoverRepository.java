package com.cardiocare.handovers;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface HandoverRepository extends JpaRepository<ShiftHandover, Long> {

    @Query("SELECT h FROM ShiftHandover h WHERE (:episodeId IS NULL OR h.episode.id = :episodeId)")
    Page<ShiftHandover> search(@Param("episodeId") Long episodeId, Pageable pageable);
}
