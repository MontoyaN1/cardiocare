package com.cardiocare.shifts;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShiftAssignmentRepository extends JpaRepository<ShiftAssignment, Long> {

    List<ShiftAssignment> findByShiftIdOrderByIdAsc(Long shiftId);

    List<ShiftAssignment> findByShiftIdIn(Collection<Long> shiftIds);

    boolean existsByShiftIdAndUserId(Long shiftId, Long userId);

    void deleteByShiftIdAndUserId(Long shiftId, Long userId);

    void deleteByShiftId(Long shiftId);
}
