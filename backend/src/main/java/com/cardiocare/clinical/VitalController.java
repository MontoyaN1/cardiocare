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
@RequestMapping("/vital-sign-records")
public class VitalController {

    private final VitalService vitalService;

    VitalController(VitalService vitalService) {
        this.vitalService = vitalService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('vitals:read')")
    PageResponse<VitalDetail> list(
            @RequestParam(required = false) Long episodeId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return vitalService.search(episodeId, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('vitals:write')")
    VitalDetail create(@RequestBody @jakarta.validation.Valid VitalCreateRequest request,
            Authentication authentication) {
        return vitalService.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('vitals:write')")
    VitalDetail correct(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid VitalCorrectionRequest request,
            Authentication authentication) {
        return vitalService.correct(id, request, authentication.getName());
    }

    @PostMapping("/{id}/annul")
    @PreAuthorize("hasAuthority('vitals:write')")
    VitalDetail annul(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid AnnulRequest request,
            Authentication authentication) {
        return vitalService.annul(id, request, authentication.getName());
    }
}
