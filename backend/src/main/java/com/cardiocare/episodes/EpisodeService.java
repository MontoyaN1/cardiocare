package com.cardiocare.episodes;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.patients.PatientRepository;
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

    EpisodeService(CareEpisodeRepository episodes, PatientRepository patients, AuditService audit) {
        this.episodes = episodes;
        this.patients = patients;
        this.audit = audit;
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
}
