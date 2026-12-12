package com.cardiocare.shifts;

import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.users.UserRepository;
import java.util.List;
import java.util.Map;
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

    ShiftService(ShiftRepository shifts, ShiftAssignmentRepository assignments, UserRepository users) {
        this.shifts = shifts;
        this.assignments = assignments;
        this.users = users;
    }

    @Transactional(readOnly = true)
    PageResponse<ShiftDetail> list(int page, int size) {
        Page<Shift> result = shifts.findAllBy(PageRequest.of(page, size, Sort.by("id")));
        Map<Long, List<Long>> porTurno = assignments.findByShiftIdIn(
                        result.getContent().stream().map(Shift::getId).toList()).stream()
                .collect(Collectors.groupingBy(a -> a.getShift().getId(),
                        Collectors.mapping(ShiftAssignment::getUserId, Collectors.toList())));
        return PageResponse.from(result, shift -> ShiftDetail.from(
                shift, porTurno.getOrDefault(shift.getId(), List.of())));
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
        return ShiftDetail.from(shift, userIds);
    }
}
