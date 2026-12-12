-- Fase 2: corrige el formato del hash de admin para DelegatingPasswordEncoder,
-- que exige el prefijo {id}. El hash V4 era válido pero venía sin prefijo.
UPDATE users
SET password_hash = '{bcrypt}' || password_hash
WHERE username = 'admin'
  AND password_hash NOT LIKE '{%';
