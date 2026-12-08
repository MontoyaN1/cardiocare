package com.cardiocare.tasks;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByEpisodeIdAndStatus(Long episodeId, String status);

    @Query("""
            SELECT t FROM Task t
            WHERE (:episodeId IS NULL OR t.episode.id = :episodeId)
              AND (:status IS NULL OR t.status = :status)
            """)
    Page<Task> search(@Param("episodeId") Long episodeId,
            @Param("status") String status, Pageable pageable);
}
