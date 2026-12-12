package com.cardiocare.ai;

import java.time.Instant;
import java.util.List;

public record AiSummaryResponse(
        String status,
        String generator,
        Long episodeId,
        List<Section> sections,
        String message,
        Instant createdAt) {

    public record Section(String title, List<Item> items) {
    }

    public record Item(String text, Source source) {
    }

    public record Source(String table, Long id) {
    }

    public static AiSummaryResponse unavailable(Long episodeId) {
        return new AiSummaryResponse("UNAVAILABLE", null, episodeId, List.of(),
                "CardioCare AI no está disponible en este momento. Las demás funciones siguen operativas; "
                        + "consulte los registros directamente desde las vistas del episodio.",
                Instant.now());
    }

    /** FastAPI no conoce el id del episodio; el proxy siempre sella ese campo. */
    public AiSummaryResponse withEpisodeId(Long episodeId) {
        return new AiSummaryResponse(status, generator, episodeId, sections, message, createdAt);
    }
}
