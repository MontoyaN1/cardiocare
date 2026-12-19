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
public class NoteService {

    private final NoteRepository notes;
    private final CareEpisodeRepository episodes;
    private final UserRepository users;
    private final AuditService audit;
    private final EntityManager em;

    NoteService(NoteRepository notes, CareEpisodeRepository episodes,
            UserRepository users, AuditService audit, EntityManager em) {
        this.notes = notes;
        this.episodes = episodes;
        this.users = users;
        this.audit = audit;
        this.em = em;
    }

    @Transactional(readOnly = true)
    PageResponse<NoteDetail> search(Long episodeId, int page, int size) {
        Page<ClinicalNote> result = notes.search(episodeId,
                PageRequest.of(page, size, Sort.by("id")));
        Map<Long, User> people = Professionals.byId(users,
                result.getContent().stream().map(ClinicalNote::getProfessionalId).toList());
        return PageResponse.from(result, n -> NoteDetail.from(n, people.get(n.getProfessionalId())));
    }

    @Transactional
    NoteDetail create(NoteCreateRequest request, String username) {
        CareEpisode episode = episodes.findById(request.episodeId())
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + request.episodeId()));
        User professional = Professionals.current(users, username);
        ClinicalNote saved = notes.save(new ClinicalNote(episode, professional.getId(), request.content()));
        audit.record(username, "NOTE_ADDED", "ClinicalNote", saved.getId());
        return NoteDetail.from(saved, professional);
    }

    @Transactional
    NoteDetail correct(Long id, NoteCorrectionRequest request, String username) {
        ClinicalNote note = find(id);
        User current = Professionals.current(users, username);
        Professionals.checkEditable(note.getProfessionalId(), current, note.getEpisode(), note.isAnnulled());
        em.persist(new ClinicalNoteVersion(note, current.getId(), request.reason().trim()));
        note.correct(request.content().trim(), current.getId(), request.reason().trim(), Instant.now());
        audit.record(username, "NOTE_CORRECTED", "ClinicalNote", id);
        return NoteDetail.from(note, current);
    }

    @Transactional
    NoteDetail annul(Long id, AnnulRequest request, String username) {
        ClinicalNote note = find(id);
        User current = Professionals.current(users, username);
        Professionals.checkEditable(note.getProfessionalId(), current, note.getEpisode(), note.isAnnulled());
        note.annul(current.getId(), request.reason().trim(), Instant.now());
        audit.record(username, "NOTE_ANNULLED", "ClinicalNote", id);
        return NoteDetail.from(note, current);
    }

    private ClinicalNote find(Long id) {
        return notes.findById(id).orElseThrow(() -> new NotFoundException("nota no encontrada: " + id));
    }
}
