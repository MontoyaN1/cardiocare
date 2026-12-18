package com.cardiocare.episodes;

import com.cardiocare.common.PageResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/care-episodes")
public class EpisodeController {

    private final EpisodeService episodeService;

    EpisodeController(EpisodeService episodeService) {
        this.episodeService = episodeService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('episodes:read')")
    PageResponse<EpisodeDetail> list(
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return episodeService.search(patientId, status, page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('episodes:read')")
    EpisodeDetail get(@PathVariable Long id) {
        return episodeService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('episodes:write')")
    EpisodeDetail create(@RequestBody @jakarta.validation.Valid EpisodeCreateRequest request,
            Authentication authentication) {
        return episodeService.create(request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('episodes:write')")
    void delete(@PathVariable Long id, Authentication authentication) {
        episodeService.delete(id, authentication.getName());
    }
}
