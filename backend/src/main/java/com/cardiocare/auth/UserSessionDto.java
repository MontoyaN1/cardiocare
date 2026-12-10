package com.cardiocare.auth;

import com.cardiocare.users.User;
import java.util.List;

public record UserSessionDto(Long id, String username, String fullName, List<String> roles,
                             List<String> permissions) {

    public static UserSessionDto from(User user) {
        return new UserSessionDto(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getRoles().stream().map(role -> role.getName()).toList(),
                user.getRoles().stream()
                        .flatMap(role -> role.getPermissions().stream())
                        .map(permission -> permission.getCode())
                        .distinct()
                        .toList());
    }
}
