package com.cardiocare.discharge;

import org.springframework.data.jpa.repository.JpaRepository;

public interface DischargeRecordRepository extends JpaRepository<DischargeRecord, Long> {

    boolean existsByEpisodeId(Long episodeId);
}
