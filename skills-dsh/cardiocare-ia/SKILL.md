---
name: cardiocare-ia
description: "Desarrollar o revisar el servicio CardioCare AI (FastAPI) y su proxy en el backend: contexto autorizado, resumen determinista con fuentes, revisión humana, resiliencia y evaluación de calidad. Usar para cualquier tarea de IA del proyecto."
---

# CardioCare AI — FastAPI con salvaguardas

## Arquitectura invariable

1. El backend es el ÚNICO cliente del servicio IA. FastAPI no tiene credenciales de PostgreSQL ni accede a datos: recibe del backend un contexto mínimo, ya filtrado por permisos del usuario solicitante (anexo §19/§21.1).
2. El proxy en Spring Boot aplica timeout y fallback: si FastAPI cae, TODAS las funciones principales siguen operando (RNF-12). Probar la caída (`docker stop`) es parte del cierre de fase.
3. Toda solicitud de IA se registra: usuario, episodio, fecha, versión del servicio, resultado — sin volcar el contexto sensible a logs ni respuestas de error.

## Generador (MVP sin LLM)

- Determinista: plantillas que reformatean los registros recibidos y citan la fuente de cada dato (tabla + id del registro). Sección sin datos ⇒ "sin información disponible". Prohibido completar huecos o redactar interpretaciones.
- Salida = borrador estructurado marcado "generado por IA — pendiente de revisión humana". Nunca se persiste como nota clínica automáticamente; el profesional acepta, corrige o descarta.
- Límites: no diagnosticar, no prescribir, no modificar órdenes, no autorizar altas/traslados, no recomendar tratamientos (§21.2). Si el prompt del usuario pide algo de eso, el servicio responde que está fuera de su alcance.

## Evaluación antes de dar por buena la funcionalidad (§21.3)

- Correr el dataset ficticio y verificar por caso: fidelidad a los registros, omisiones graves, datos inventados (objetivo: cero), claridad, trazabilidad de cada dato a su fuente, formato consistente.
- La fluidez del texto NO es criterio de corrección. Un resumen sin citas verificables se rechaza.

## IA-2 opcional (LLM local)

- Solo después de IA-1 sólida: reemplazar el generador por LLM local vía Ollama, conservando el mismo contrato de contexto y de salida (fuentes y marcado de revisión incluidos).
- Prohibido enviar datos a servicios externos o APIs en la nube, aunque sean ficticios: la norma del proyecto es local.

## Checklist de revisión de un cambio en `ai/`

- [ ] Sin driver/credenciales de PostgreSQL en el servicio ni en su imagen.
- [ ] Contexto recibido limitado y sin campos de más.
- [ ] Cada dato de la salida tiene fuente verificable; cero contenido no trazable a la entrada.
- [ ] Marcado de borrador + acción de revisión humana en la UI que lo consume.
- [ ] Caída del servicio no rompe el resto (verificado en ejecución).

Lectura mínima: `ai/` + proxy/timeout en backend + contrato de contexto. No abrir seeds completos ni remotes ajenos. Protocolo: `cardiocare-contexto`.
