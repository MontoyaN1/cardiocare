package com.cardiocare.tasks;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.users.User;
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
        Map<Long, User> people = users.findAllById(vigentes.values().stream().distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        return PageResponse.from(result, task -> {
            Long assigneeId = vigentes.get(task.getId());
            return TaskDetail.from(task, assigneeId, assigneeId == null ? null : people.get(assigneeId));
        });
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
        Task saved = tasks.save(new Task(episode, request.title(), request.description(),
                request.instructions(), request.precautions(), request.relevantInfo(), request.dueDate()));
        User creator = users.findByUsername(username).orElseThrow();
        assignments.save(new TaskAssignment(saved, creator.getId()));
        audit.record(username, "TASK_CREATED", "Task", saved.getId());
        return TaskDetail.from(saved, creator.getId(), creator);
    }

    @Transactional
    TaskDetail edit(Long id, TaskEditRequest request, String username) {
        Task task = find(id);
        requireActive(task);
        task.edit(request.title().trim(), blankToNull(request.description()), blankToNull(request.instructions()),
                blankToNull(request.precautions()), blankToNull(request.relevantInfo()), request.dueDate());
        audit.record(username, "TASK_EDITED", "Task", id);
        Long vigente = vigentes(List.of(id)).get(id);
        return TaskDetail.from(task, vigente, vigente == null ? null : users.findById(vigente).orElse(null));
    }

    @Transactional
    void delete(Long id, String username) {
        Task task = find(id);
        requireActive(task);
        assignments.deleteAll(assignments.findByTaskIdIn(List.of(id)));
        tasks.delete(task);
        audit.record(username, "TASK_DELETED", "Task", id);
    }

    private Task find(Long id) {
        return tasks.findById(id).orElseThrow(() -> new NotFoundException("tarea no encontrada: " + id));
    }

    private static void requireActive(Task task) {
        CareEpisode episode = task.getEpisode();
        if (!"ACTIVE".equals(episode.getStatus()) || episode.getDischargeDate() != null) {
            throw new ConflictException("el episodio está cerrado");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    @Transactional
    TaskDetail updateStatus(Long id, TaskStatusUpdateRequest request, String username) {
        Task task = tasks.findById(id)
                .orElseThrow(() -> new NotFoundException("tarea no encontrada: " + id));
        task.transitionTo(request.status());
        audit.record(username, "TASK_STATUS_CHANGED", "Task", id);
        Long vigente = vigentes(List.of(id)).get(id);
        return TaskDetail.from(task, vigente, vigente == null ? null : users.findById(vigente).orElse(null));
    }
}
