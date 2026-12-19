package com.cardiocare.ai;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AiController {

    private final AiProxyService aiProxyService;

    AiController(AiProxyService aiProxyService) {
        this.aiProxyService = aiProxyService;
    }

    @PostMapping("/ai/episodes/{id}/summary")
    @PreAuthorize("hasAuthority('ai:read')")
    AiSummaryResponse summary(@PathVariable Long id, Authentication authentication) {
        return aiProxyService.summarize(id, authentication.getName());
    }

    @PostMapping("/ai/episodes/{id}/summary/review")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('ai:read')")
    AiRevisionDetalle review(
            @PathVariable Long id,
            @RequestBody @jakarta.validation.Valid AiRevisionRequest request,
            Authentication authentication) {
        return aiProxyService.review(id, request, authentication.getName());
    }
}
