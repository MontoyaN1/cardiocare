package com.cardiocare.handovers;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record HandoverDetail(
        Long id,
        Long episodeId,
        Long deliveredBy,
        Long receivedBy,
        String situation,
        String background,
        String assessment,
        String recommendation,
        Instant deliveredAt,
        Instant receivedAt) {

    static HandoverDetail from(ShiftHandover handover) {
        return new HandoverDetail(
                handover.getId(),
                handover.getEpisode().getId(),
                handover.getDeliveredBy(),
                handover.getReceivedBy(),
                handover.getSituation(),
                handover.getBackground(),
                handover.getAssessment(),
                handover.getRecommendation(),
                handover.getDeliveredAt(),
                handover.getReceivedAt());
    }
}
