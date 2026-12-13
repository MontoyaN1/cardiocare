package com.cardiocare.admin;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.BadRequestException;
import com.cardiocare.common.ConflictException;
import com.cardiocare.users.Role;
import com.cardiocare.users.RoleRepository;
import com.cardiocare.users.User;
import com.cardiocare.users.UserRepository;
import java.util.List;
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
}
