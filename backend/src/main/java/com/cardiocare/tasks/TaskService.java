package com.cardiocare.tasks;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.users.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TaskService {

    private final TaskRepository tasks;
    private final TaskAssignmentRepository assignments;
    private final CareEpisodeRepository episodes;
    private final UserRepository users;
    private final AuditService audit;

    TaskService(TaskRepository tasks, TaskAssignmentRepository assignments,
            CareEpisodeRepository episodes, UserRepository users, AuditService audit) {
        this.tasks = tasks;
        this.assignments = assignments;
        this.episodes = episodes;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    PageResponse<TaskDetail> search(Long episodeId, String status, Boolean overdue, int page, int size) {
        Page<Task> result = tasks.search(episodeId, status,
                // nunca null: PG enlaza un placeholder null en "IS FALSE" como bytea
                Boolean.TRUE.equals(overdue), PageRequest.of(page, size, Sort.by("id")));
        Map<Long, Long> vigentes = vigentes(result.getContent().stream().map(Task::getId).toList());
        return PageResponse.from(result, task -> TaskDetail.from(task, vigentes.get(task.getId())));
    }

    /** Asignación vigente por task = primera fila del orden (task asc, id desc). */
    private Map<Long, Long> vigentes(List<Long> taskIds) {
        return assignments.findByTaskIdIn(taskIds).stream()
                .collect(Collectors.toMap(a -> a.getTask().getId(), TaskAssignment::getUserId,
                        (primera, siguiente) -> primera));
    }

    @Transactional
    TaskDetail create(TaskCreateRequest request, String username) {
        CareEpisode episode = episodes.findById(request.episodeId())
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + request.episodeId()));
        Task saved = tasks.save(new Task(episode, request.title(), request.description(), request.dueDate()));
        Long userId = users.findByUsername(username).orElseThrow().getId();
        assignments.save(new TaskAssignment(saved, userId));
        audit.record(username, "TASK_CREATED", "Task", saved.getId());
        return TaskDetail.from(saved, userId);
    }

    @Transactional
    TaskDetail updateStatus(Long id, TaskStatusUpdateRequest request, String username) {
        Task task = tasks.findById(id)
                .orElseThrow(() -> new NotFoundException("tarea no encontrada: " + id));
        task.setStatus(request.status().name());
        audit.record(username, "TASK_STATUS_CHANGED", "Task", id);
        Long vigente = vigentes(List.of(id)).get(id);
        return TaskDetail.from(task, vigente);
    }
}
