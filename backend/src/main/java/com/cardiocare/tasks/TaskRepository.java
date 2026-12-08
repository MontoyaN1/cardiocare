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
            SELECT count(t) FROM Task t
            WHERE t.dueDate IS NOT NULL
              AND t.dueDate < CURRENT_TIMESTAMP
              AND t.status <> 'COMPLETED'
            """)
    long countOverdue();

    @Query("""
            SELECT t FROM Task t
            WHERE (:episodeId IS NULL OR t.episode.id = :episodeId)
              AND (:status IS NULL OR t.status = :status)
              AND (:overdue IS FALSE OR (
                    t.dueDate IS NOT NULL AND t.dueDate < CURRENT_TIMESTAMP AND t.status <> 'COMPLETED'))
            """)
    Page<Task> search(@Param("episodeId") Long episodeId,
            @Param("status") String status, @Param("overdue") boolean overdue, Pageable pageable);
}
