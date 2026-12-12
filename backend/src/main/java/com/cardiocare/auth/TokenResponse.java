package com.cardiocare.auth;

import java.time.Instant;

public record TokenResponse(String token, Instant expiresAt, UserSessionDto user) {
}
