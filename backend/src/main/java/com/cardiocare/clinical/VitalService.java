package com.cardiocare.clinical;

import com.cardiocare.audit.AuditService;
import com.cardiocare.common.NotFoundException;
import com.cardiocare.common.PageResponse;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.users.User;
import com.cardiocare.users.UserRepository;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.Map;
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
    private final EntityManager em;

    VitalService(VitalSignRepository vitals, CareEpisodeRepository episodes,
            UserRepository users, AuditService audit, EntityManager em) {
        this.vitals = vitals;
        this.episodes = episodes;
        this.users = users;
        this.audit = audit;
        this.em = em;
    }

    @Transactional(readOnly = true)
    PageResponse<VitalDetail> search(Long episodeId, int page, int size) {
        Page<VitalSignRecord> result = vitals.search(episodeId,
                PageRequest.of(page, size, Sort.by("id")));
        Map<Long, User> people = Professionals.byId(users,
                result.getContent().stream().map(VitalSignRecord::getProfessionalId).toList());
        return PageResponse.from(result, v -> VitalDetail.from(v, people.get(v.getProfessionalId())));
    }

    @Transactional
    VitalDetail create(VitalCreateRequest request, String username) {
        CareEpisode episode = episodes.findById(request.episodeId())
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + request.episodeId()));
        User professional = Professionals.current(users, username);
        VitalSignRecord saved = vitals.save(new VitalSignRecord(
                episode, professional.getId(),
                request.systolicPressure(), request.diastolicPressure(), request.heartRate(),
                request.respiratoryRate(), request.oxygenSaturation(), request.temperature()));
        audit.record(username, "VITAL_RECORDED", "VitalSignRecord", saved.getId());
        return VitalDetail.from(saved, professional);
    }

    @Transactional
    VitalDetail correct(Long id, VitalCorrectionRequest request, String username) {
        VitalSignRecord record = find(id);
        User current = Professionals.current(users, username);
        Professionals.checkEditable(record.getProfessionalId(), current, record.getEpisode(), record.isAnnulled());
        em.persist(new VitalSignRecordVersion(record, current.getId(), request.reason().trim()));
        record.correct(request.systolicPressure(), request.diastolicPressure(), request.heartRate(),
                request.respiratoryRate(), request.oxygenSaturation(), request.temperature(),
                current.getId(), request.reason().trim(), Instant.now());
        audit.record(username, "VITAL_CORRECTED", "VitalSignRecord", id);
        return VitalDetail.from(record, users.findById(record.getProfessionalId()).orElse(null));
    }

    @Transactional
    VitalDetail annul(Long id, AnnulRequest request, String username) {
        VitalSignRecord record = find(id);
        User current = Professionals.current(users, username);
        Professionals.checkEditable(record.getProfessionalId(), current, record.getEpisode(), record.isAnnulled());
        record.annul(current.getId(), request.reason().trim(), Instant.now());
        audit.record(username, "VITAL_ANNULLED", "VitalSignRecord", id);
        return VitalDetail.from(record, current);
    }

    private VitalSignRecord find(Long id) {
        return vitals.findById(id).orElseThrow(() -> new NotFoundException("registro no encontrado: " + id));
    }
}
