package com.cardiocare.clinical;

import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.users.User;
import com.cardiocare.users.UserRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.access.AccessDeniedException;

/** Utilidades compartidas por vitales y notas: nombres de profesionales y reglas de corrección. */
final class Professionals {

    private Professionals() {
    }

    static String name(User user) {
        return user == null ? null : user.getFullName();
    }

    static List<String> roles(User user) {
        return user == null ? null : user.getRoles().stream().map(role -> role.getName()).sorted().toList();
    }

    static Map<Long, User> byId(UserRepository users, Collection<Long> ids) {
        return users.findAllById(ids.stream().distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
    }

    static User current(UserRepository users, String username) {
        return users.findByUsername(username).orElseThrow(() -> new NotFoundException("usuario no encontrado"));
    }

    /** Solo quien registró corrige o anula, con el episodio activo y el registro vigente. */
    static void checkEditable(Long authorId, User current, CareEpisode episode, boolean annulled) {
        if (!authorId.equals(current.getId())) {
            throw new AccessDeniedException("solo quien registró puede modificar el registro");
        }
        if (!"ACTIVE".equals(episode.getStatus()) || episode.getDischargeDate() != null) {
            throw new ConflictException("el episodio está cerrado");
        }
        if (annulled) {
            throw new ConflictException("el registro está anulado");
        }
    }
}
