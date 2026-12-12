package com.cardiocare.tasks;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TaskAssignmentRepository extends JpaRepository<TaskAssignment, Long> {

    /** Para derivar la asignación vigente: la última fila por task gana. */
    @Query("""
            SELECT a FROM TaskAssignment a
            WHERE a.task.id IN :taskIds
            ORDER BY a.task.id ASC, a.id DESC
            """)
    List<TaskAssignment> findByTaskIdIn(@Param("taskIds") Collection<Long> taskIds);
}
