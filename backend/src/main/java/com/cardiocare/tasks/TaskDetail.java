package com.cardiocare.tasks;

import com.cardiocare.users.User;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record TaskDetail(
        Long id,
        Long episodeId,
        String title,
        String description,
        String instructions,
        String precautions,
        String relevantInfo,
        String status,
        Instant dueDate,
        Long assigneeId,
        String assigneeName,
        List<String> assigneeRoles,
        Instant createdAt) {

    static TaskDetail from(Task task, Long assigneeId, User assignee) {
        return new TaskDetail(
                task.getId(),
                task.getEpisode().getId(),
                task.getTitle(),
                task.getDescription(),
                task.getInstructions(),
                task.getPrecautions(),
                task.getRelevantInfo(),
                task.getStatus(),
                task.getDueDate(),
                assigneeId,
                assignee == null ? null : assignee.getFullName(),
                assignee == null ? null : assignee.getRoles().stream().map(role -> role.getName()).sorted().toList(),
                task.getCreatedAt());
    }
}
