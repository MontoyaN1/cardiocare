package com.cardiocare.admin;

import com.cardiocare.users.User;
import java.util.List;

public record UsuarioDetalle(Long id, String username, String fullName, boolean enabled, List<String> roles) {

    static UsuarioDetalle from(User user) {
        return new UsuarioDetalle(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.isEnabled(),
                user.getRoles().stream().map(r -> r.getName()).sorted().toList());
    }
}
