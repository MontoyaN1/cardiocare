package com.cardiocare.ai;

import java.math.BigDecimal;
import java.util.List;

/**
 * Contexto limitado que Spring arma con sus propios datos y envía a FastAPI.
 * Es TODO lo que el servicio IA ve del sistema (regla dura 5): sin credenciales,
 * sin consultas directas, solo lo necesario para el resumen.
 */
public record EpisodeContext(
        EpisodeBrief episode,
        List<VitalBrief> vitals,
        List<NoteBrief> notes,
        List<TaskBrief> pendingTasks,
        List<TaskBrief> completedTasks,
        List<HandoverBrief> handovers) {

    public record EpisodeBrief(Long id, String patientName, String admissionDate,
            String dischargeDate, String status) {
    }

    public record VitalBrief(Long id, String recordedAt, BigDecimal heartRate,
            BigDecimal systolicPressure, BigDecimal diastolicPressure,
            BigDecimal oxygenSaturation, BigDecimal temperature) {
    }

    public record NoteBrief(Long id, String createdAt, String content) {
    }

    public record TaskBrief(Long id, String title, String status, String dueDate, boolean overdue) {
    }

    public record HandoverBrief(Long id, String deliveredAt, String receivedAt) {
    }
}
