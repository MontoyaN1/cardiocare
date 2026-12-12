package com.cardiocare.clinical;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record VitalCreateRequest(
        @NotNull Long episodeId,
        @DecimalMin("20") @DecimalMax("300") BigDecimal systolicPressure,
        @DecimalMin("10") @DecimalMax("200") BigDecimal diastolicPressure,
        @DecimalMin("0") @DecimalMax("300") BigDecimal heartRate,
        @DecimalMin("0") @DecimalMax("80") BigDecimal respiratoryRate,
        @DecimalMin("0") @DecimalMax("100") BigDecimal oxygenSaturation,
        @DecimalMin("25") @DecimalMax("45") BigDecimal temperature) {
}
