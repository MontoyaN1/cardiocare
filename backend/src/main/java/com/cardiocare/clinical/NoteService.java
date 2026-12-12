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
public class NoteService {

    private final NoteRepository notes;
    private final CareEpisodeRepository episodes;
    private final UserRepository users;
    private final AuditService audit;

    NoteService(NoteRepository notes, CareEpisodeRepository episodes,
            UserRepository users, AuditService audit) {
        this.notes = notes;
        this.episodes = episodes;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    PageResponse<NoteDetail> search(Long episodeId, int page, int size) {
        Page<ClinicalNote> result = notes.search(episodeId,
                PageRequest.of(page, size, Sort.by("id")));
        return PageResponse.from(result, NoteDetail::from);
    }

    @Transactional
    NoteDetail create(NoteCreateRequest request, String username) {
        CareEpisode episode = episodes.findById(request.episodeId())
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + request.episodeId()));
        Long professionalId = users.findByUsername(username).orElseThrow().getId();
        ClinicalNote saved = notes.save(new ClinicalNote(episode, professionalId, request.content()));
        audit.record(username, "NOTE_ADDED", "ClinicalNote", saved.getId());
        return NoteDetail.from(saved);
    }
}
