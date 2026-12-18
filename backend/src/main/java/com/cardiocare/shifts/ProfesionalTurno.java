package com.cardiocare.shifts;

import com.cardiocare.users.User;
import java.util.List;

public record ProfesionalTurno(Long id, String username, String fullName, List<String> roles) {

    static ProfesionalTurno from(User user) {
        return new ProfesionalTurno(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getRoles().stream().map(role -> role.getName()).sorted().toList());
    }
}
