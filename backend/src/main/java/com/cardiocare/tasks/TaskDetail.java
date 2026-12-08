package com.cardiocare.tasks;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record TaskDetail(
        Long id,
        Long episodeId,
        String title,
        String description,
        String status,
        Instant dueDate,
        Long assigneeId,
        Instant createdAt) {

    static TaskDetail from(Task task, Long assigneeId) {
        return new TaskDetail(
                task.getId(),
                task.getEpisode().getId(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getDueDate(),
                assigneeId,
                task.getCreatedAt());
    }
}
