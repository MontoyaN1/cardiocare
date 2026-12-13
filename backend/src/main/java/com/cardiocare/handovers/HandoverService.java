package com.cardiocare.handovers;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.BadRequestException;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.users.User;
import com.cardiocare.common.PageResponse;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.tasks.Task;
import com.cardiocare.tasks.TaskAssignment;
import com.cardiocare.tasks.TaskAssignmentRepository;
import com.cardiocare.tasks.TaskRepository;
import com.cardiocare.users.UserRepository;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HandoverService {

    private final HandoverRepository handovers;
    private final CareEpisodeRepository episodes;
    private final UserRepository users;
    private final TaskRepository tasks;
    private final TaskAssignmentRepository assignments;
    private final AuditService audit;

    HandoverService(HandoverRepository handovers, CareEpisodeRepository episodes,
            UserRepository users, TaskRepository tasks,
            TaskAssignmentRepository assignments, AuditService audit) {
        this.handovers = handovers;
        this.episodes = episodes;
        this.users = users;
        this.tasks = tasks;
        this.assignments = assignments;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    PageResponse<HandoverDetail> search(Long episodeId, int page, int size) {
        Page<ShiftHandover> result = handovers.search(episodeId,
                PageRequest.of(page, size, Sort.by("id")));
        return PageResponse.from(result, HandoverDetail::from);
    }

    @Transactional
    HandoverDetail create(HandoverCreateRequest request, String username) {
        CareEpisode episode = episodes.findById(request.episodeId())
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + request.episodeId()));
        Long deliveredBy = users.findByUsername(username).orElseThrow().getId();
        ShiftHandover saved = handovers.save(new ShiftHandover(
                episode, deliveredBy,
                request.situation(), request.background(), request.assessment(), request.recommendation()));
        return HandoverDetail.from(saved);
    }

    /**
     * Confirmación de recepción: transacción única que fija received_by/received_at
     * y transfiere las actividades PENDING del episodio al equipo entrante
     * (regla 7.5: las pendientes no desaparecen — solo cambia el responsable).
     */
    @Transactional
    HandoverDetail confirm(Long id, HandoverConfirmRequest request, String username) {
        ShiftHandover handover = handovers.findById(id)
                .orElseThrow(() -> new NotFoundException("entrega de turno no encontrada: " + id));
        User authenticated = users.findByUsername(username).orElseThrow();
        users.findById(request.receivedBy())
                .orElseThrow(() -> new NotFoundException("usuario no encontrado: " + request.receivedBy()));
        // Identidad verificada en backend: receivedBy debe ser quien confirma (contrato ConfirmacionHandover).
        if (!authenticated.getId().equals(request.receivedBy())) {
            throw new BadRequestException("receivedBy debe coincidir con el usuario autenticado");
        }
        if (handover.getReceivedAt() != null) {
            throw new ConflictException("la entrega ya fue confirmada");
        }
        handover.confirmar(request.receivedBy(), Instant.now());
        for (Task pendiente : tasks.findByEpisodeIdAndStatus(handover.getEpisode().getId(), "PENDING")) {
            assignments.save(new TaskAssignment(pendiente, request.receivedBy()));
        }
        audit.record(username, "HANDOVER_CONFIRMED", "ShiftHandover", id);
        return HandoverDetail.from(handover);
    }
}
