package com.cardiocare.tasks;

import com.cardiocare.common.PageResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/tasks")
public class TaskController {

    private final TaskService taskService;

    TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('tasks:read')")
    PageResponse<TaskDetail> list(
            @RequestParam(required = false) Long episodeId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Boolean overdue,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return taskService.search(episodeId, status, overdue, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('tasks:write')")
    TaskDetail create(@RequestBody @jakarta.validation.Valid TaskCreateRequest request,
            Authentication authentication) {
        return taskService.create(request, authentication.getName());
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('tasks:write')")
    TaskDetail updateStatus(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid TaskStatusUpdateRequest request,
            Authentication authentication) {
        return taskService.updateStatus(id, request, authentication.getName());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('tasks:write')")
    TaskDetail edit(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid TaskEditRequest request,
            Authentication authentication) {
        return taskService.edit(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('tasks:write')")
    void delete(@PathVariable Long id, Authentication authentication) {
        taskService.delete(id, authentication.getName());
    }
}
