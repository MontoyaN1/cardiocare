package com.cardiocare.discharge;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/care-episodes/{id}/discharge")
public class DischargeController {

    private final DischargeService service;

    public DischargeController(DischargeService service) {
        this.service = service;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('episodes:discharge')")
    ResponseEntity<DischargeResponse> authorize(@PathVariable Long id,
                                                @RequestBody DischargeRequest request,
                                                Authentication authentication) {
        DischargeResponse response = service.authorize(id, request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
