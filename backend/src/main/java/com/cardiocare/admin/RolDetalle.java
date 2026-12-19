package com.cardiocare.admin;

import com.cardiocare.users.Role;

public record RolDetalle(String name, String description) {

    static RolDetalle from(Role role) {
        return new RolDetalle(role.getName(), role.getDescription());
    }
}
