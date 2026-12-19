package com.cardiocare.shifts;

import com.cardiocare.common.PageResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/shifts")
public class ShiftController {

    private final ShiftService shiftService;

    ShiftController(ShiftService shiftService) {
        this.shiftService = shiftService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('shifts:read')")
    PageResponse<ShiftDetail> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return shiftService.list(page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('shifts:write')")
    ShiftDetail create(@RequestBody @jakarta.validation.Valid ShiftCreateRequest request) {
        return shiftService.create(request);
    }

    @PostMapping("/{id}/assignments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('shifts:write')")
    ShiftDetail assign(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid AssignmentCreateRequest request) {
        return shiftService.assign(id, request);
    }

    @DeleteMapping("/{id}/assignments/{userId}")
    @PreAuthorize("hasAuthority('shifts:write')")
    ShiftDetail unassign(
            @PathVariable Long id,
            @PathVariable Long userId,
            Authentication authentication) {
        return shiftService.unassign(id, userId, authentication.getName());
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAuthority('shifts:write')")
    ShiftDetail update(@PathVariable Long id,
            @RequestBody @jakarta.validation.Valid ShiftCreateRequest request,
            Authentication authentication) {
        return shiftService.update(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('shifts:write')")
    void delete(@PathVariable Long id, Authentication authentication) {
        shiftService.delete(id, authentication.getName());
    }
}
