package com.cardiocare.admin;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.BadRequestException;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.users.Role;
import com.cardiocare.users.RoleRepository;
import com.cardiocare.users.User;
import com.cardiocare.users.UserRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminUserService {

    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder passwordEncoder;
    private final AuditService audit;

    AdminUserService(UserRepository users, RoleRepository roles, PasswordEncoder passwordEncoder, AuditService audit) {
        this.users = users;
        this.roles = roles;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    List<UsuarioDetalle> listUsers() {
        return users.findAll().stream().map(UsuarioDetalle::from).toList();
    }

    @Transactional(readOnly = true)
    List<RolDetalle> listRoles() {
        return roles.findAll().stream().map(RolDetalle::from).toList();
    }

    @Transactional
    UsuarioDetalle create(UsuarioNuevo request, String actor) {
        if (users.findByUsername(request.username()).isPresent()) {
            throw new ConflictException("el nombre de usuario ya existe");
        }
        User user = new User(request.username(), passwordEncoder.encode(request.password()), request.fullName());
        for (String roleName : request.roles()) {
            Role role = roles.findByName(roleName)
                    .orElseThrow(() -> new BadRequestException("rol desconocido: " + roleName));
            user.assignRole(role);
        }
        User saved = users.save(user);
        audit.record(actor, "USER_CREATED", "User", saved.getId());
        return UsuarioDetalle.from(saved);
    }

    @Transactional
    UsuarioDetalle update(Long id, UsuarioActualizacion request, String actor) {
        User user = users.findById(id).orElseThrow(() -> new NotFoundException("usuario no encontrado"));
        Set<Role> nextRoles = resolveRoles(request.roles());
        boolean nextEnabled = request.enabled() == null ? user.isEnabled() : request.enabled();
        boolean keepsAdmin = nextEnabled && nextRoles.stream().anyMatch(role -> "ADMIN".equals(role.getName()));
        if (isActiveAdmin(user) && !keepsAdmin && countActiveAdmins() <= 1) {
            throw new ConflictException("debe quedar al menos un administrador activo");
        }
        user.rename(request.fullName().trim());
        user.replaceRoles(nextRoles);
        user.setEnabled(nextEnabled);
        if (request.password() != null && !request.password().isBlank()) {
            if (request.password().length() < 6) {
                throw new BadRequestException("la contraseña debe tener al menos 6 caracteres");
            }
            user.changePassword(passwordEncoder.encode(request.password()));
        }
        audit.record(actor, "USER_UPDATED", "User", user.getId());
        return UsuarioDetalle.from(user);
    }

    @Transactional
    UsuarioDetalle disable(Long id, String actor) {
        User user = users.findById(id).orElseThrow(() -> new NotFoundException("usuario no encontrado"));
        if (user.getUsername().equals(actor)) {
            throw new ConflictException("no se puede desactivar la sesión actual");
        }
        if (isActiveAdmin(user) && countActiveAdmins() <= 1) {
            throw new ConflictException("debe quedar al menos un administrador activo");
        }
        user.setEnabled(false);
        audit.record(actor, "USER_DISABLED", "User", user.getId());
        return UsuarioDetalle.from(user);
    }

    private Set<Role> resolveRoles(List<String> names) {
        Set<Role> next = new HashSet<>();
        for (String roleName : names) {
            next.add(roles.findByName(roleName)
                    .orElseThrow(() -> new BadRequestException("rol desconocido: " + roleName)));
        }
        return next;
    }

    private boolean isActiveAdmin(User user) {
        return user.isEnabled() && user.getRoles().stream().anyMatch(role -> "ADMIN".equals(role.getName()));
    }

    private long countActiveAdmins() {
        return users.findAll().stream().filter(this::isActiveAdmin).count();
    }
}
