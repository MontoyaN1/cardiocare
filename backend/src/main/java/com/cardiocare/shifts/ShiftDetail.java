package com.cardiocare.shifts;

import java.time.Instant;
import java.util.List;

public record ShiftDetail(
        Long id,
        String name,
        Instant startsAt,
        Instant endsAt,
        List<AssignmentDetail> assignments) {

    public record AssignmentDetail(Long userId) {
    }

    static ShiftDetail from(Shift shift, List<Long> userIds) {
        return new ShiftDetail(
                shift.getId(),
                shift.getName(),
                shift.getStartsAt(),
                shift.getEndsAt(),
                userIds.stream().map(AssignmentDetail::new).toList());
    }
}
