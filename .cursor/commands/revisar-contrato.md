 Revisa el cambio de contrato como si fueras el otro carril:

1. Lee el diff de `contracts/openapi.yaml` en la rama actual.
2. Clasifica el impacto: nuevo endpoint / campo nuevo (minor) vs cambio o eliminación de forma (major → coordinar en fase).
3. Verifica:
   - Errores con el formato uniforme documentado.
   - Permisos declarados (qué roles pueden llamarlo).
   - Campos sensibles (clínicos) mínimos: solo lo necesario.
   - Paginación y filtros consistentes con los demás endpoints.
4. Escribe la revisión desde el carril contrario: si soy backend, revisa como frontend (¿la UI puede renderizar esto? ¿faltan estados?); si soy frontend, revisa como backend (¿permisos? ¿validaciones? ¿auditoría?).
5. Veredicto: APROBAR / PEDIR CAMBIOS, con la lista exacta de ajustes.
