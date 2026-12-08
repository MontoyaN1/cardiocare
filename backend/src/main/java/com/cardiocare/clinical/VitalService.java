package com.cardiocare.clinical;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.users.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class VitalService {

    private final VitalSignRepository vitals;
    private final CareEpisodeRepository episodes;
    private final UserRepository users;
    private final AuditService audit;

    VitalService(VitalSignRepository vitals, CareEpisodeRepository episodes,
            UserRepository users, AuditService audit) {
        this.vitals = vitals;
        this.episodes = episodes;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    PageResponse<VitalDetail> search(Long episodeId, int page, int size) {
        Page<VitalSignRecord> result = vitals.search(episodeId,
                PageRequest.of(page, size, Sort.by("id")));
        return PageResponse.from(result, VitalDetail::from);
    }

    @Transactional
    VitalDetail create(VitalCreateRequest request, String username) {
        CareEpisode episode = episodes.findById(request.episodeId())
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + request.episodeId()));
        Long professionalId = users.findByUsername(username).orElseThrow().getId();
        VitalSignRecord saved = vitals.save(new VitalSignRecord(
                episode, professionalId,
                request.systolicPressure(), request.diastolicPressure(), request.heartRate(),
                request.respiratoryRate(), request.oxygenSaturation(), request.temperature()));
        audit.record(username, "VITAL_RECORDED", "VitalSignRecord", saved.getId());
        return VitalDetail.from(saved);
    }
}
