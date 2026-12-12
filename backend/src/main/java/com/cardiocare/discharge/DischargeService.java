package com.cardiocare.discharge;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.users.UserRepository;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DischargeService {

    private final CareEpisodeRepository episodes;
    private final DischargeRecordRepository discharges;
    private final UserRepository users;
    private final AuditService audit;

    public DischargeService(CareEpisodeRepository episodes, DischargeRecordRepository discharges,
                            UserRepository users, AuditService audit) {
        this.episodes = episodes;
        this.discharges = discharges;
        this.users = users;
        this.audit = audit;
    }

    /** Autoriza el alta: registro único por episodio, cierre transaccional y auditoría. */
    @Transactional
    DischargeResponse authorize(Long episodeId, DischargeRequest request, String username) {
        CareEpisode episode = episodes.findById(episodeId)
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + episodeId));
        if (!"ACTIVE".equals(episode.getStatus())) {
            throw new ConflictException("el episodio ya está cerrado");
        }
        if (discharges.existsByEpisodeId(episodeId)) {
            throw new ConflictException("el episodio ya tiene alta registrada");
        }

        var usuario = users.findByUsername(username).orElseThrow();
        Instant egreso = request.dischargeDateOActual();
        DischargeRecord guardada = discharges.save(
                new DischargeRecord(episode, usuario.getId(), egreso, request.instructions(), request.followUp()));
        episode.cerrar(egreso);
        episodes.save(episode); // flush explícito: lecturas JDBC ajenas a Hibernate ven el cierre
        audit.record(username, "DISCHARGE_AUTHORIZED", "CareEpisode", episodeId);
        return new DischargeResponse(guardada.getId(), episodeId, usuario.getId(), usuario.getFullName(),
                egreso, request.instructions(), request.followUp());
    }
}
