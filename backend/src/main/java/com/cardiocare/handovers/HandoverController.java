package com.cardiocare.handovers;

import com.cardiocare.common.PageResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/shift-handovers")
public class HandoverController {

    private final HandoverService handoverService;

    HandoverController(HandoverService handoverService) {
        this.handoverService = handoverService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('handovers:read')")
    PageResponse<HandoverDetail> list(
            @RequestParam(required = false) Long episodeId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return handoverService.search(episodeId, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('handovers:write')")
    HandoverDetail create(@RequestBody @jakarta.validation.Valid HandoverCreateRequest request,
            Authentication authentication) {
        return handoverService.create(request, authentication.getName());
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("hasAuthority('handovers:receive')")
    HandoverDetail confirm(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid HandoverConfirmRequest request,
            Authentication authentication) {
        return handoverService.confirm(id, request, authentication.getName());
    }
}
