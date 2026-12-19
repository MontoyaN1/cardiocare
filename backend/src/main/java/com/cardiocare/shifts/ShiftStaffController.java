package com.cardiocare.shifts;

import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ShiftStaffController {

    private final ShiftService shiftService;

    ShiftStaffController(ShiftService shiftService) {
        this.shiftService = shiftService;
    }

    @GetMapping("/shift-staff")
    @PreAuthorize("hasAuthority('shifts:read')")
    List<ProfesionalTurno> listStaff() {
        return shiftService.listStaff();
    }
}
