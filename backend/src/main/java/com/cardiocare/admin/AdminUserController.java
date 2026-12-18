package com.cardiocare.admin;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AdminUserController {

    private final AdminUserService adminUserService;

    AdminUserController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('users:read')")
    List<UsuarioDetalle> listUsers() {
        return adminUserService.listUsers();
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('users:write')")
    UsuarioDetalle create(@RequestBody @jakarta.validation.Valid UsuarioNuevo request, Authentication authentication) {
        return adminUserService.create(request, authentication.getName());
    }

    @PatchMapping("/users/{id}")
    @PreAuthorize("hasAuthority('users:write')")
    UsuarioDetalle update(
            @PathVariable Long id,
            @RequestBody @jakarta.validation.Valid UsuarioActualizacion request,
            Authentication authentication) {
        return adminUserService.update(id, request, authentication.getName());
    }

    @DeleteMapping("/users/{id}")
    @PreAuthorize("hasAuthority('users:write')")
    UsuarioDetalle disable(@PathVariable Long id, Authentication authentication) {
        return adminUserService.disable(id, authentication.getName());
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('users:read')")
    List<RolDetalle> listRoles() {
        return adminUserService.listRoles();
    }
}
