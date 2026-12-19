package com.cardiocare.episodes;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.ConflictException;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.patients.PatientRepository;
import jakarta.persistence.EntityManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EpisodeService {

    private final CareEpisodeRepository episodes;
    private final PatientRepository patients;
    private final AuditService audit;
    private final EntityManager em;

    EpisodeService(CareEpisodeRepository episodes, PatientRepository patients, AuditService audit,
            EntityManager em) {
        this.episodes = episodes;
        this.patients = patients;
        this.audit = audit;
        this.em = em;
    }

    @Transactional(readOnly = true)
    PageResponse<EpisodeDetail> search(Long patientId, String status, int page, int size) {
        Page<CareEpisode> result = episodes.search(patientId, status,
                PageRequest.of(page, size, Sort.by("id")));
        return PageResponse.from(result, EpisodeDetail::from);
    }

    @Transactional(readOnly = true)
    EpisodeDetail getById(Long id) {
        return episodes.findById(id)
                .map(EpisodeDetail::from)
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + id));
    }

    @Transactional
    EpisodeDetail create(EpisodeCreateRequest request, String username) {
        var patient = patients.findById(request.patientId())
                .orElseThrow(() -> new NotFoundException("paciente no encontrado: " + request.patientId()));
        CareEpisode saved = episodes.save(new CareEpisode(patient, request.admissionDate()));
        audit.record(username, "EPISODE_CREATED", "CareEpisode", saved.getId());
        return EpisodeDetail.from(saved);
    }

    /**
     * Elimina un episodio ACTIVE creado por error y sus dependientes.
     * Los CLOSED (con alta) no se borran: conserva trazabilidad del cierre.
     */
    @Transactional
    void delete(Long id, String username) {
        CareEpisode episode = episodes.findById(id)
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + id));
        if (!"ACTIVE".equals(episode.getStatus()) || episode.getDischargeDate() != null) {
            throw new ConflictException("el episodio ya está cerrado y no puede eliminarse");
        }
        Long episodeId = episode.getId();
        deleteDependents(episodeId);
        episodes.delete(episode);
        audit.record(username, "EPISODE_DELETED", "CareEpisode", episodeId);
    }

    private void deleteDependents(Long episodeId) {
        em.createNativeQuery("""
                DELETE FROM task_assignments
                WHERE task_id IN (SELECT id FROM tasks WHERE episode_id = :id)
                """).setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("DELETE FROM tasks WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("""
                DELETE FROM vital_sign_record_versions
                WHERE record_id IN (SELECT id FROM vital_sign_records WHERE episode_id = :id)
                """).setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("""
                DELETE FROM clinical_note_versions
                WHERE note_id IN (SELECT id FROM clinical_notes WHERE episode_id = :id)
                """).setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("DELETE FROM vital_sign_records WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("DELETE FROM clinical_notes WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("DELETE FROM shift_handovers WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("DELETE FROM discharge_records WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("DELETE FROM ai_draft_reviews WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
        em.createNativeQuery("UPDATE ai_requests SET episode_id = NULL WHERE episode_id = :id")
                .setParameter("id", episodeId).executeUpdate();
    }
}
