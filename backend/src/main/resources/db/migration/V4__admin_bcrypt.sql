-- Fase 2: la semilla del admin pasa de {noop} a BCrypt real.
-- Hash de 'admin123' generado con BCryptPasswordEncoder; solo para el prototipo local (datos ficticios).
UPDATE users SET password_hash = '$2a$10$6/z8A9k4.V5Iwbjr9d7sbupa2M2oOPIMMZQZUkipS6KZCyopP0YUq'
WHERE username = 'admin';
