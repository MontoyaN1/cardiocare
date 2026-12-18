package com.cardiocare.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record UsuarioActualizacion(
        @NotBlank @Size(max = 150) String fullName,
        @Size(max = 72) String password,
        Boolean enabled,
        @NotEmpty List<@NotBlank String> roles) {
}
