package com.cardiocare.common;

/** Solicitud inválida (400) — p. ej. transición de estado fuera del flujo. */
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
