"""Generadores de borrador: plantillas deterministas (IA-1) y LLM local (IA-2).
Ambos devuelven el mismo SummaryDraft con referencias a la fuente de cada dato.
Nada se inventa: si el contexto no trae el dato, se dice "Sin información disponible"
(regla dura 6). El LLM pasa por un validador que rechaza fuentes fuera del contexto."""

import json
import re

from openai import OpenAI

from models import EpisodeContext, Fuente, Item, Seccion, SummaryDraft
from settings import settings

SIN_INFO = "Sin información disponible"


def _seccion_vacia(title: str, ctx: EpisodeContext) -> Seccion:
    return Seccion(title=title, items=[Item(text=SIN_INFO, source=Fuente(table="care_episodes", id=ctx.episode.id))])


def resumen_determinista(ctx: EpisodeContext, generator: str = "templates") -> SummaryDraft:
    sections: list[Seccion] = []
    ep = ctx.episode
    alta = f" Alta hospitalaria: {ep.dischargeDate}." if ep.dischargeDate else ""
    sections.append(Seccion(title="Información general", items=[
        Item(text=f"Paciente {ep.patientName}. Ingreso {ep.admissionDate}. Estado: {ep.status}.{alta}",
             source=Fuente(table="care_episodes", id=ep.id)),
    ]))

    if ctx.vitals:
        ult = ctx.vitals[-1]
        partes = []
        if ult.systolicPressure and ult.diastolicPressure:
            partes.append(f"TA {ult.systolicPressure}/{ult.diastolicPressure} mmHg")
        if ult.heartRate:
            partes.append(f"FC {ult.heartRate} lpm")
        if ult.oxygenSaturation:
            partes.append(f"SpO2 {ult.oxygenSaturation}%")
        if ult.temperature:
            partes.append(f"T {ult.temperature} °C")
        texto = f"Último registro ({ult.recordedAt}): " + (", ".join(partes) if partes else SIN_INFO) + "."
        if len(ctx.vitals) >= 2 and ctx.vitals[-1].heartRate and ctx.vitals[-2].heartRate:
            delta = ctx.vitals[-1].heartRate - ctx.vitals[-2].heartRate
            texto += f" FC {'en ascenso' if delta > 0 else 'en descenso' if delta < 0 else 'estable'} respecto a la toma previa."
        sections.append(Seccion(title="Signos vitales recientes", items=[
            Item(text=texto, source=Fuente(table="vital_sign_records", id=ult.id)),
        ]))
    else:
        sections.append(_seccion_vacia("Signos vitales recientes", ctx))

    if ctx.notes:
        sections.append(Seccion(title="Evolución documentada", items=[
            Item(text=f"({n.createdAt}) {n.content}", source=Fuente(table="clinical_notes", id=n.id))
            for n in ctx.notes
        ]))
    else:
        sections.append(_seccion_vacia("Evolución documentada", ctx))

    if ctx.pendingTasks:
        sections.append(Seccion(title="Actividades pendientes", items=[
            Item(text=t.title + (" — VENCIDA" if t.overdue else ""),
                 source=Fuente(table="tasks", id=t.id))
            for t in ctx.pendingTasks
        ]))
    else:
        sections.append(_seccion_vacia("Actividades pendientes", ctx))

    if ctx.completedTasks:
        sections.append(Seccion(title="Actividades realizadas", items=[
            Item(text=t.title, source=Fuente(table="tasks", id=t.id))
            for t in ctx.completedTasks
        ]))
    else:
        sections.append(_seccion_vacia("Actividades realizadas", ctx))

    if ctx.handovers:
        ult = ctx.handovers[-1]
        estado = "con recepción confirmada" if ult.receivedAt else "pendiente de confirmación"
        sections.append(Seccion(title="Entregas de turno", items=[
            Item(text=f"Última entrega registrada ({ult.deliveredAt}), {estado}.",
                 source=Fuente(table="shift_handovers", id=ult.id)),
        ]))
    else:
        sections.append(_seccion_vacia("Entregas de turno", ctx))

    return SummaryDraft(status="OK", generator=generator, sections=sections)


def _fuentes_validas(ctx: EpisodeContext) -> set[tuple[str, int]]:
    validas = {("care_episodes", ctx.episode.id)}
    validas |= {("vital_sign_records", v.id) for v in ctx.vitals}
    validas |= {("clinical_notes", n.id) for n in ctx.notes}
    validas |= {("tasks", t.id) for t in ctx.pendingTasks + ctx.completedTasks}
    validas |= {("shift_handovers", h.id) for h in ctx.handovers}
    return validas


# Los LLM pequeños citan la clave JSON (episode, vitals…) en vez de la tabla real;
# se normaliza el alias y la validación por id sigue estricta contra el contexto.
_ALIAS_TABLA = {
    "episode": "care_episodes",
    "episodio": "care_episodes",
    "vitals": "vital_sign_records",
    "vital_signs": "vital_sign_records",
    "notes": "clinical_notes",
    "clinical_note": "clinical_notes",
    "pendingTasks": "tasks",
    "completedTasks": "tasks",
    "task": "tasks",
    "handovers": "shift_handovers",
    "shift_handover": "shift_handovers",
}


def resumen_llm(ctx: EpisodeContext) -> SummaryDraft:
    """IA-2: reformatea el contexto con un LLM OpenAI-compatible (Ollama local,
    DeepSeek, OpenAI…). El validador rechaza cualquier fuente que no exista en el
    contexto recibido; si el resultado no pasa la validación o el LLM falla,
    degrada al determinista sin romper la respuesta (RNF-12)."""
    client = OpenAI(base_url=settings.llm_base_url, api_key=settings.llm_api_key,
                    timeout=settings.llm_timeout_seconds)
    prompt = (
        "Eres CardioCare AI. Con EXCLUSIVAMENTE los datos del contexto JSON, produce un objeto JSON "
        'con forma {"sections": [{"title": "...", "items": [{"text": "...", "source": {"table": "...", "id": 1}}]}]} '
        "con estas secciones: Información general, Signos vitales recientes, Evolución documentada, "
        "Actividades pendientes, Actividades realizadas, Entregas de turno. "
        "Cada item debe citar la fuente EXACTA (table e id) del dato tomado del contexto; los ids y tablas "
        "permitidos son solo: care_episodes, vital_sign_records, clinical_notes, tasks, shift_handovers "
        "(el id debe existir en el campo del contexto correspondiente). Si un dato no existe, usa el texto "
        "'Sin información disponible' con source care_episodes del episodio. "
        "No inventes ni agregues nada clínico. Responde únicamente el JSON."
    )
    completion = client.chat.completions.create(
        model=settings.llm_model,
        messages=[
            {"role": "system", "content": prompt},
            {"role": "user", "content": ctx.model_dump_json()},
        ],
    )
    contenido = completion.choices[0].message.content or ""
    match = re.search(r"\{.*\}", contenido, re.DOTALL)
    if not match:
        return resumen_determinista(ctx, generator="templates-fallback")
    try:
        data = json.loads(match.group(0))
        secciones = []
        validas = _fuentes_validas(ctx)
        for s in data.get("sections", []):
            items = []
            for i in s.get("items", []):
                canon = _ALIAS_TABLA.get(str(i["source"]["table"]), str(i["source"]["table"]))
                source_id = int(i["source"]["id"])
                texto = str(i["text"]).strip()
                if (canon, source_id) not in validas or not texto:
                    continue
                items.append(Item(text=texto, source=Fuente(table=canon, id=source_id)))
            if items:
                secciones.append(Seccion(title=str(s.get("title", "")), items=items))
        if not secciones:
            return resumen_determinista(ctx, generator="templates-fallback")
        return SummaryDraft(status="OK", generator="llm", sections=secciones)
    except (json.JSONDecodeError, KeyError, TypeError, ValueError):
        return resumen_determinista(ctx, generator="templates-fallback")
