package com.cardiocare.tasks;

import com.cardiocare.common.BadRequestException;
import com.cardiocare.episodes.CareEpisode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "tasks")
public class Task {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "episode_id", nullable = false)
    private CareEpisode episode;

    @Column(nullable = false, length = 150)
    private String title;

    @Column
    private String description;

    @Column
    private String instructions;

    @Column
    private String precautions;

    @Column(name = "relevant_info")
    private String relevantInfo;

    @Column(nullable = false, length = 30)
    private String status = "PENDING";

    @Column(name = "due_date")
    private Instant dueDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected Task() {
    }

    public Task(CareEpisode episode, String title, String description, Instant dueDate) {
        this(episode, title, description, null, null, null, dueDate);
    }

    public Task(CareEpisode episode, String title, String description, String instructions,
            String precautions, String relevantInfo, Instant dueDate) {
        this.episode = episode;
        this.title = title;
        this.description = description;
        this.instructions = instructions;
        this.precautions = precautions;
        this.relevantInfo = relevantInfo;
        this.dueDate = dueDate;
    }

    public void edit(String title, String description, String instructions, String precautions,
            String relevantInfo, Instant dueDate) {
        this.title = title;
        this.description = description;
        this.instructions = instructions;
        this.precautions = precautions;
        this.relevantInfo = relevantInfo;
        this.dueDate = dueDate;
    }

    public Long getId() {
        return id;
    }

    public CareEpisode getEpisode() {
        return episode;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public String getInstructions() {
        return instructions;
    }

    public String getPrecautions() {
        return precautions;
    }

    public String getRelevantInfo() {
        return relevantInfo;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    /** Flujo permitido: PENDING → IN_PROGRESS → COMPLETED (contrato RF-11). */
    public void transitionTo(TaskStatus next) {
        TaskStatus current;
        try {
            current = TaskStatus.valueOf(status);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("estado actual desconocido");
        }
        boolean ok = (current == TaskStatus.PENDING && next == TaskStatus.IN_PROGRESS)
                || (current == TaskStatus.IN_PROGRESS && next == TaskStatus.COMPLETED);
        if (!ok) {
            throw new BadRequestException("estado fuera del flujo permitido");
        }
        this.status = next.name();
    }

    public Instant getDueDate() {
        return dueDate;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
