package com.cardiocare.common;

public class UnauthorizedException extends RuntimeException {

    public UnauthorizedException() {
        super("credenciales inválidas");
    }
}
