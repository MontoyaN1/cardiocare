package com.cardiocare.clinical;

import com.cardiocare.common.PageResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/clinical-notes")
public class NoteController {

    private final NoteService noteService;

    NoteController(NoteService noteService) {
        this.noteService = noteService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('notes:read')")
    PageResponse<NoteDetail> list(
            @RequestParam(required = false) Long episodeId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return noteService.search(episodeId, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('notes:write')")
    NoteDetail create(@RequestBody @jakarta.validation.Valid NoteCreateRequest request,
            Authentication authentication) {
        return noteService.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('notes:write')")
    NoteDetail correct(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid NoteCorrectionRequest request,
            Authentication authentication) {
        return noteService.correct(id, request, authentication.getName());
    }

    @PostMapping("/{id}/annul")
    @PreAuthorize("hasAuthority('notes:write')")
    NoteDetail annul(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid AnnulRequest request,
            Authentication authentication) {
        return noteService.annul(id, request, authentication.getName());
    }
}
