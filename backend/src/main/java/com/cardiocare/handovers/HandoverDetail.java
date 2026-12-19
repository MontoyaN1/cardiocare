package com.cardiocare.handovers;

import com.cardiocare.episodes.EpisodeDetail;
import com.cardiocare.users.User;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.function.Function;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record HandoverDetail(
        Long id,
        Long episodeId,
        EpisodeDetail episode,
        Long deliveredBy,
        String deliveredByName,
        List<String> deliveredByRoles,
        Long receivedBy,
        String receivedByName,
        List<String> receivedByRoles,
        String situation,
        String background,
        String assessment,
        String recommendation,
        Instant deliveredAt,
        Instant receivedAt) {

    static HandoverDetail from(ShiftHandover handover, Function<Long, User> userOf) {
        User delivered = userOf.apply(handover.getDeliveredBy());
        Long receivedBy = handover.getReceivedBy();
        User received = receivedBy == null ? null : userOf.apply(receivedBy);
        return new HandoverDetail(
                handover.getId(),
                handover.getEpisode().getId(),
                EpisodeDetail.from(handover.getEpisode()),
                handover.getDeliveredBy(),
                delivered == null ? null : delivered.getFullName(),
                rolesOf(delivered),
                receivedBy,
                received == null ? null : received.getFullName(),
                rolesOf(received),
                handover.getSituation(),
                handover.getBackground(),
                handover.getAssessment(),
                handover.getRecommendation(),
                handover.getDeliveredAt(),
                handover.getReceivedAt());
    }

    private static List<String> rolesOf(User user) {
        if (user == null) {
            return null;
        }
        return user.getRoles().stream().map(role -> role.getName()).sorted().toList();
    }
}
