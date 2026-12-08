package com.cardiocare.ai;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Registro de solicitudes IA: solo metadatos, sin volcar contexto ni borrador. */
@Entity
@Table(name = "ai_requests")
public class AiRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "episode_id")
    private Long episodeId;

    @Column(length = 40)
    private String generator;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected AiRequest() {
    }

    public AiRequest(Long userId, Long episodeId, String generator, String status) {
        this.userId = userId;
        this.episodeId = episodeId;
        this.generator = generator;
        this.status = status;
    }

    public Long getId() {
        return id;
    }
}
