package com.cardiocare.ai;

import com.cardiocare.common.NotFoundException;
import com.cardiocare.episodes.CareEpisode;
import com.cardiocare.episodes.CareEpisodeRepository;
import com.cardiocare.handovers.HandoverRepository;
import com.cardiocare.patients.Patient;
import com.cardiocare.patients.PatientRepository;
import com.cardiocare.tasks.Task;
import com.cardiocare.tasks.TaskRepository;
import com.cardiocare.users.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

@Service
public class AiProxyService {

    private final CareEpisodeRepository episodes;
    private final PatientRepository patients;
    private final com.cardiocare.clinical.VitalSignRepository vitals;
    private final com.cardiocare.clinical.NoteRepository notes;
    private final TaskRepository tasks;
    private final HandoverRepository handovers;
    private final UserRepository users;
    private final com.cardiocare.ai.AiRequestRepository aiRequests;
    private final AiDraftReviewRepository draftReviews;
    private final RestClient rest;

    AiProxyService(CareEpisodeRepository episodes, PatientRepository patients,
            com.cardiocare.clinical.VitalSignRepository vitals,
            com.cardiocare.clinical.NoteRepository notes,
            TaskRepository tasks, HandoverRepository handovers,
            UserRepository users, AiRequestRepository aiRequests,
            AiDraftReviewRepository draftReviews,
            @Value("${ai.service.base-url:http://localhost:8000}") String baseUrl,
            @Value("${ai.service.timeout-ms:5000}") long timeoutMs) {
        this.episodes = episodes;
        this.patients = patients;
        this.vitals = vitals;
        this.notes = notes;
        this.tasks = tasks;
        this.handovers = handovers;
        this.users = users;
        this.aiRequests = aiRequests;
        this.draftReviews = draftReviews;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));
        this.rest = RestClient.builder().requestFactory(factory).baseUrl(baseUrl).build();
    }

    /** Borrador de resumen: arma el contexto limitado, llama a FastAPI y registra la solicitud. */
    @Transactional
    AiSummaryResponse summarize(Long episodeId, String username) {
        EpisodeContext context = buildContext(episodeId);
        Long userId = users.findByUsername(username).orElseThrow().getId();

        AiSummaryResponse response;
        String registrado;
        try {
            response = rest.post()
                    .uri("/ai/episode-summary")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(context)
                    .retrieve()
                    .body(AiSummaryResponse.class);
            if (response == null || response.status() == null) {
                throw new IllegalStateException("respuesta IA sin estado");
            }
            registrado = "UNAVAILABLE".equals(response.status()) ? "DEGRADED" : "OK";
            response = response.withEpisodeId(episodeId);
        } catch (ResourceAccessException | IllegalStateException ex) {
            // RNF-12: el servicio IA caído degrada sin romper el resto del sistema.
            response = AiSummaryResponse.unavailable(episodeId);
            registrado = "DEGRADED";
        }
        aiRequests.save(new com.cardiocare.ai.AiRequest(userId, episodeId, response.generator(), registrado));
        return response;
    }

    /**
     * Registra la decisión humana sobre el borrador. No crea notas clínicas (regla dura 6).
     */
    @Transactional
    AiRevisionDetalle review(Long episodeId, AiRevisionRequest request, String username) {
        if (!episodes.existsById(episodeId)) {
            throw new NotFoundException("episodio no encontrado: " + episodeId);
        }
        var user = users.findByUsername(username).orElseThrow();
        AiDraftReview saved = draftReviews.save(new AiDraftReview(
                episodeId, user.getId(), request.decision().name(), request.comment()));
        return new AiRevisionDetalle(
                saved.getId(),
                saved.getEpisodeId(),
                saved.getDecision(),
                saved.getComment(),
                username,
                saved.getCreatedAt());
    }

    private EpisodeContext buildContext(Long episodeId) {
        CareEpisode episode = episodes.findById(episodeId)
                .orElseThrow(() -> new NotFoundException("episodio no encontrado: " + episodeId));
        Patient patient = patients.findById(episode.getPatient().getId()).orElseThrow();

        List<EpisodeContext.VitalBrief> vitalsBrief = reverse(
                vitals.searchValid(episodeId, PageRequest.of(0, 10, Sort.by("id").descending())).getContent())
                .stream().map(v -> new EpisodeContext.VitalBrief(v.getId(), v.getRecordedAt().toString(),
                        v.getHeartRate(), v.getSystolicPressure(), v.getDiastolicPressure(),
                        v.getOxygenSaturation(), v.getTemperature()))
                .toList();
        List<EpisodeContext.NoteBrief> notesBrief = reverse(
                notes.searchValid(episodeId, PageRequest.of(0, 10, Sort.by("id").descending())).getContent())
                .stream().map(n -> new EpisodeContext.NoteBrief(n.getId(), n.getCreatedAt().toString(), n.getContent()))
                .toList();
        List<Task> allTasks = tasks.search(episodeId, null, false,
                PageRequest.of(0, 100, Sort.by("id"))).getContent();
        Instant now = Instant.now();
        List<EpisodeContext.TaskBrief> pending = allTasks.stream()
                .filter(t -> !"COMPLETED".equals(t.getStatus()))
                .map(t -> new EpisodeContext.TaskBrief(t.getId(), t.getTitle(), t.getStatus(),
                        t.getDueDate() == null ? null : t.getDueDate().toString(),
                        t.getDueDate() != null && t.getDueDate().isBefore(now)))
                .toList();
        List<EpisodeContext.TaskBrief> completed = allTasks.stream()
                .filter(t -> "COMPLETED".equals(t.getStatus()))
                .map(t -> new EpisodeContext.TaskBrief(t.getId(), t.getTitle(), t.getStatus(),
                        t.getDueDate() == null ? null : t.getDueDate().toString(), false))
                .toList();
        List<EpisodeContext.HandoverBrief> handoversBrief = reverse(
                handovers.search(episodeId, PageRequest.of(0, 3, Sort.by("id").descending())).getContent())
                .stream().map(h -> new EpisodeContext.HandoverBrief(h.getId(),
                        h.getDeliveredAt().toString(),
                        h.getReceivedAt() == null ? null : h.getReceivedAt().toString()))
                .toList();

        return new EpisodeContext(
                new EpisodeContext.EpisodeBrief(episode.getId(),
                        patient.getFirstName() + " " + patient.getLastName(),
                        episode.getAdmissionDate().toString(),
                        episode.getDischargeDate() == null ? null : episode.getDischargeDate().toString(),
                        episode.getStatus()),
                vitalsBrief, notesBrief, pending, completed, handoversBrief);
    }

    private static <T> List<T> reverse(List<T> list) {
        List<T> copy = new java.util.ArrayList<>(list);
        Collections.reverse(copy);
        return copy;
    }
}
