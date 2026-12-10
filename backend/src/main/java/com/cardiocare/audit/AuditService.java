package com.cardiocare.audit;

import com.cardiocare.users.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Trazabilidad mínima (RNF-08): cada escritura clínica relevante registra
 * usuario, acción, entidad y fecha. Sin datos clínicos en el registro.
 */
@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void record(String username, String action, String entityName, Long entityId) {
        Long userId = userRepository.findByUsername(username).map(com.cardiocare.users.User::getId).orElse(null);
        auditLogRepository.save(new AuditLog(userId, action, entityName, entityId));
    }
}
