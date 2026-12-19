package com.cardiocare.fase4;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Fase 4 — integración de turnos, asignaciones y handovers SBAR contra la BD real.
 * Paths relativos al context-path (ver docs/reportes/fase-2.md, hallazgo 3).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Fase4TurnosHandoversTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    private String bearer() throws Exception {
        return bearerAs("admin", "admin123");
    }

    private String bearerAs(String username, String password) throws Exception {
        String response = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + response.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private int idDe(String username) {
        Integer id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Integer.class, username);
        return id == null ? -1 : id;
    }

    @Test
    void crearTask_201_yPendiente() throws Exception {
        mvc.perform(post("/tasks").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,"title":"Control de signos vitales",
                                 "instructions":"Tomar TA y FC","precautions":"No omitir el registro",
                                 "relevantInfo":"Registrar en Signos vitales"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.instructions").value("Tomar TA y FC"))
                .andExpect(jsonPath("$.precautions").value("No omitir el registro"))
                .andExpect(jsonPath("$.relevantInfo").value("Registrar en Signos vitales"))
                .andExpect(jsonPath("$.assigneeName").isNotEmpty())
                .andExpect(jsonPath("$.assigneeRoles").isArray());
    }

    @Test
    void listarTasks_filtraPorEpisodioYEstado() throws Exception {
        mvc.perform(get("/tasks").param("episodeId", "1").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3));

        mvc.perform(get("/tasks").param("episodeId", "1").param("status", "PENDING")
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void cambiarEstado_200_yEstadoInvalido400() throws Exception {
        mvc.perform(patch("/tasks/1/status").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mvc.perform(patch("/tasks/1/status").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"EXPLOTA\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(patch("/tasks/1/status").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());

        // Retroceso COMPLETED → PENDING fuera del flujo (contrato 400).
        mvc.perform(patch("/tasks/1/status").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PENDING\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void crearTask_episodioInexistente_404() throws Exception {
        mvc.perform(post("/tasks").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":9999,\"title\":\"Tarea fantasma\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void crearTurno_201_yFechasInvalidas400() throws Exception {
        mvc.perform(post("/shifts").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Turno noche UCI","startsAt":"2026-12-08T19:00:00Z",
                                 "endsAt":"2026-12-09T07:00:00Z"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber());

        mvc.perform(post("/shifts").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Turno imposible","startsAt":"2026-12-08T19:00:00Z",
                                 "endsAt":"2026-12-08T07:00:00Z"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void asignarProfesional_201_yTurnoInexistente404() throws Exception {
        String creado = mvc.perform(post("/shifts").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Turno mañana planta 3","startsAt":"2026-12-08T07:00:00Z",
                                 "endsAt":"2026-12-08T19:00:00Z"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        int shiftId = JsonPath.<Integer>read(creado, "$.id");

        mvc.perform(post("/shifts/" + shiftId + "/assignments").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":" + idDe("enfermera1") + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assignments[0].userId").value(idDe("enfermera1")))
                .andExpect(jsonPath("$.assignments[0].fullName").isNotEmpty())
                .andExpect(jsonPath("$.assignments[0].username").value("enfermera1"));

        mvc.perform(get("/shift-staff").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.username=='enfermera1')].fullName").isNotEmpty());

        mvc.perform(post("/shifts/9999/assignments").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"userId\":" + idDe("enfermera1") + "}"))
                .andExpect(status().isNotFound());

        mvc.perform(delete("/shifts/" + shiftId + "/assignments/" + idDe("enfermera1"))
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignments").isEmpty());
    }

    @Test
    void actualizarYEliminarTurno() throws Exception {
        String creado = mvc.perform(post("/shifts").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Turno editable","startsAt":"2026-12-10T07:00:00Z",
                                 "endsAt":"2026-12-10T19:00:00Z"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        int shiftId = JsonPath.<Integer>read(creado, "$.id");

        mvc.perform(patch("/shifts/" + shiftId).header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Turno editado","startsAt":"2026-12-10T08:00:00Z",
                                 "endsAt":"2026-12-10T20:00:00Z"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Turno editado"));

        mvc.perform(delete("/shifts/" + shiftId).header("Authorization", bearer()))
                .andExpect(status().isNoContent());

        mvc.perform(patch("/shifts/" + shiftId).header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Turno fantasma","startsAt":"2026-12-10T08:00:00Z",
                                 "endsAt":"2026-12-10T20:00:00Z"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void crearHandover_201_sbarObligatorio() throws Exception {
        mvc.perform(post("/shift-handovers").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,
                                 "situation":"Paciente postoperatorio día 5, estable",
                                 "background":"CABG, sin complicaciones quirúrgicas",
                                 "assessment":"Dolor controlado, drenaje con débito normal",
                                 "recommendation":"Continuar movilización temprana"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.deliveredAt").exists())
                .andExpect(jsonPath("$.receivedAt").doesNotExist());

        mvc.perform(post("/shift-handovers").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":1,\"situation\":\"Sin SBAR completo\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void confirmarHandover_trasladaPendientes_yReconfirm409() throws Exception {
        String creado = mvc.perform(post("/shift-handovers").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,
                                 "situation":"Situación estable al cierre",
                                 "background":"Postoperatorio día 5",
                                 "assessment":"Sin novedades",
                                 "recommendation":"Mantener plan actual"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        int handoverId = JsonPath.<Integer>read(creado, "$.id");
        int enfermera1 = idDe("enfermera1");

        // Identidad: quien confirma debe ser receivedBy (token de enfermera1).
        mvc.perform(post("/shift-handovers/" + handoverId + "/confirm")
                        .header("Authorization", bearerAs("enfermera1", "enfermera123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"receivedBy\":" + enfermera1 + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receivedAt").exists())
                .andExpect(jsonPath("$.deliveredByName").isNotEmpty())
                .andExpect(jsonPath("$.episode.patientName").isNotEmpty())
                .andExpect(jsonPath("$.episode.status").value("ACTIVE"))
                .andExpect(jsonPath("$.receivedByName").isNotEmpty())
                .andExpect(jsonPath("$.deliveredByRoles").isArray())
                .andExpect(jsonPath("$.receivedByRoles[0]").value("ENFERMERO"));

        Integer transferidas = jdbc.queryForObject("""
                SELECT count(*) FROM task_assignments a
                JOIN tasks t ON t.id = a.task_id
                WHERE t.episode_id = 1 AND t.status = 'PENDING' AND a.user_id = ?
                """, Integer.class, enfermera1);
        assertThat(transferidas).isGreaterThanOrEqualTo(2);

        mvc.perform(post("/shift-handovers/" + handoverId + "/confirm")
                        .header("Authorization", bearerAs("enfermera1", "enfermera123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"receivedBy\":" + enfermera1 + "}"))
                .andExpect(status().isConflict());
    }

    @Test
    void confirmar_usuarioInexistente_404() throws Exception {
        String creado = mvc.perform(post("/shift-handovers").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,
                                 "situation":"S",
                                 "background":"B",
                                 "assessment":"A",
                                 "recommendation":"R"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        int handoverId = JsonPath.<Integer>read(creado, "$.id");

        mvc.perform(post("/shift-handovers/" + handoverId + "/confirm").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"receivedBy\":9999}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void confirmar_handoverInexistente_404() throws Exception {
        mvc.perform(post("/shift-handovers/9999/confirm").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"receivedBy\":1}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void auditoria_registraHandoverConfirmado() throws Exception {
        String creado = mvc.perform(post("/shift-handovers").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,
                                 "situation":"S",
                                 "background":"B",
                                 "assessment":"A",
                                 "recommendation":"R"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        int handoverId = JsonPath.<Integer>read(creado, "$.id");

        mvc.perform(post("/shift-handovers/" + handoverId + "/confirm")
                        .header("Authorization", bearerAs("enfermera1", "enfermera123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"receivedBy\":" + idDe("enfermera1") + "}"))
                .andExpect(status().isOk());

        Integer registros = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE action = 'HANDOVER_CONFIRMED'", Integer.class);
        assertThat(registros).isGreaterThanOrEqualTo(1);
    }

    @Test
    void confirmar_receivedByDistinto_400() throws Exception {
        String creado = mvc.perform(post("/shift-handovers").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,
                                 "situation":"S",
                                 "background":"B",
                                 "assessment":"A",
                                 "recommendation":"R"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        int handoverId = JsonPath.<Integer>read(creado, "$.id");

        mvc.perform(post("/shift-handovers/" + handoverId + "/confirm").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"receivedBy\":" + idDe("enfermera1") + "}"))
                .andExpect(status().isBadRequest());
    }
}
