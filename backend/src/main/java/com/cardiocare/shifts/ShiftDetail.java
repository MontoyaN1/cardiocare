package com.cardiocare.shifts;

import java.time.Instant;
import java.util.List;

public record ShiftDetail(
        Long id,
        String name,
        Instant startsAt,
        Instant endsAt,
        List<AssignmentDetail> assignments) {

    public record AssignmentDetail(Long userId, String username, String fullName, List<String> roles) {
    }

    static ShiftDetail from(Shift shift, List<AssignmentDetail> assignments) {
        return new ShiftDetail(
                shift.getId(),
                shift.getName(),
                shift.getStartsAt(),
                shift.getEndsAt(),
                assignments);
    }
}
