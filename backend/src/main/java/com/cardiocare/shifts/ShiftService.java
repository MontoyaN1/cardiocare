package com.cardiocare.shifts;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.users.User;
import com.cardiocare.users.UserRepository;
import java.util.Collection;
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
public class ShiftService {

    private final ShiftRepository shifts;
    private final ShiftAssignmentRepository assignments;
    private final UserRepository users;
    private final AuditService audit;

    ShiftService(ShiftRepository shifts, ShiftAssignmentRepository assignments, UserRepository users, AuditService audit) {
        this.shifts = shifts;
        this.assignments = assignments;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    PageResponse<ShiftDetail> list(int page, int size) {
        Page<Shift> result = shifts.findAllBy(PageRequest.of(page, size, Sort.by("id")));
        Map<Long, List<Long>> porTurno = assignments.findByShiftIdIn(
                        result.getContent().stream().map(Shift::getId).toList()).stream()
                .collect(Collectors.groupingBy(a -> a.getShift().getId(),
                        Collectors.mapping(ShiftAssignment::getUserId, Collectors.toList())));
        return PageResponse.from(result, shift -> ShiftDetail.from(
                shift, assignmentDetails(porTurno.getOrDefault(shift.getId(), List.of()))));
    }

    @Transactional(readOnly = true)
    List<ProfesionalTurno> listStaff() {
        return users.findAll().stream()
                .filter(User::isEnabled)
                .sorted((a, b) -> a.getFullName().compareToIgnoreCase(b.getFullName()))
                .map(ProfesionalTurno::from)
                .toList();
    }

    @Transactional
    ShiftDetail create(ShiftCreateRequest request) {
        Shift saved = shifts.save(new Shift(request.name(), request.startsAt(), request.endsAt()));
        return ShiftDetail.from(saved, List.of());
    }

    @Transactional
    ShiftDetail assign(Long shiftId, AssignmentCreateRequest request) {
        Shift shift = shifts.findById(shiftId)
                .orElseThrow(() -> new NotFoundException("turno no encontrado: " + shiftId));
        users.findById(request.userId())
                .orElseThrow(() -> new NotFoundException("usuario no encontrado: " + request.userId()));
        if (assignments.existsByShiftIdAndUserId(shiftId, request.userId())) {
            throw new ConflictException("el profesional ya está asignado a ese turno");
        }
        assignments.save(new ShiftAssignment(shift, request.userId()));
        List<Long> userIds = assignments.findByShiftIdOrderByIdAsc(shiftId).stream()
                .map(ShiftAssignment::getUserId).toList();
        return ShiftDetail.from(shift, assignmentDetails(userIds));
    }

    @Transactional
    ShiftDetail unassign(Long shiftId, Long userId, String username) {
        Shift shift = shifts.findById(shiftId)
                .orElseThrow(() -> new NotFoundException("turno no encontrado: " + shiftId));
        if (!assignments.existsByShiftIdAndUserId(shiftId, userId)) {
            throw new NotFoundException("asignación no encontrada: turno " + shiftId + ", usuario " + userId);
        }
        assignments.deleteByShiftIdAndUserId(shiftId, userId);
        audit.record(username, "SHIFT_UNASSIGNED", "Shift", shiftId);
        List<Long> userIds = assignments.findByShiftIdOrderByIdAsc(shiftId).stream()
                .map(ShiftAssignment::getUserId).toList();
        return ShiftDetail.from(shift, assignmentDetails(userIds));
    }

    @Transactional
    ShiftDetail update(Long shiftId, ShiftCreateRequest request, String username) {
        Shift shift = shifts.findById(shiftId)
                .orElseThrow(() -> new NotFoundException("turno no encontrado: " + shiftId));
        shift.update(request.name(), request.startsAt(), request.endsAt());
        audit.record(username, "SHIFT_UPDATED", "Shift", shiftId);
        List<Long> userIds = assignments.findByShiftIdOrderByIdAsc(shiftId).stream()
                .map(ShiftAssignment::getUserId).toList();
        return ShiftDetail.from(shift, assignmentDetails(userIds));
    }

    private List<ShiftDetail.AssignmentDetail> assignmentDetails(Collection<Long> userIds) {
        if (userIds.isEmpty()) {
            return List.of();
        }
        Map<Long, User> porId = users.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        return userIds.stream().map(id -> {
            User user = porId.get(id);
            if (user == null) {
                return new ShiftDetail.AssignmentDetail(id, "", "Profesional no disponible", List.of());
            }
            return new ShiftDetail.AssignmentDetail(
                    user.getId(),
                    user.getUsername(),
                    user.getFullName(),
                    user.getRoles().stream().map(role -> role.getName()).sorted().toList());
        }).toList();
    }

    @Transactional
    void delete(Long shiftId, String username) {
        Shift shift = shifts.findById(shiftId)
                .orElseThrow(() -> new NotFoundException("turno no encontrado: " + shiftId));
        assignments.deleteByShiftId(shiftId);
        shifts.delete(shift);
        audit.record(username, "SHIFT_DELETED", "Shift", shiftId);
    }
}
