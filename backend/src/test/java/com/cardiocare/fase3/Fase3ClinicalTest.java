package com.cardiocare.fase3;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Fase 3 (relevo A) — signos vitales, notas clínicas y actividades vencidas
 * contra la BD real. Paths relativos al context-path (hallazgo 3 de F2).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Fase3ClinicalTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    private String bearer() throws Exception {
        String response = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"admin123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + response.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    @Test
    void registrarVitales_201_conTrazabilidad() throws Exception {
        mvc.perform(post("/vital-sign-records").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,"systolicPressure":118,"diastolicPressure":76,
                                 "heartRate":72,"respiratoryRate":16,"oxygenSaturation":98,
                                 "temperature":36.6}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.professionalId").value(1))
                .andExpect(jsonPath("$.recordedAt").exists());
    }

    @Test
    void vitales_fueraDeRango_400() throws Exception {
        mvc.perform(post("/vital-sign-records").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":1,\"systolicPressure\":500}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void vitales_episodioInexistente_404() throws Exception {
        mvc.perform(post("/vital-sign-records").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":9999,\"heartRate\":70}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void listarVitales_porEpisodio() throws Exception {
        mvc.perform(post("/vital-sign-records").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":1,\"heartRate\":75}"))
                .andExpect(status().isCreated());

        mvc.perform(get("/vital-sign-records").param("episodeId", "1")
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3));
    }

    @Test
    void notas_crear_201_yListar() throws Exception {
        mvc.perform(post("/clinical-notes").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":1,\"content\":\"Paciente refiere mejoría del dolor\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.professionalId").value(1));

        mvc.perform(get("/clinical-notes").param("episodeId", "1")
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void nota_sinContenido_400() throws Exception {
        mvc.perform(post("/clinical-notes").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":1,\"content\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void tasksVencidas_seFiltranConOverdue() throws Exception {
        mvc.perform(post("/tasks").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"episodeId":1,"title":"Tarea vencida",
                                 "dueDate":"2026-01-01T08:00:00Z"}
                                """))
                .andExpect(status().isCreated());

        mvc.perform(get("/tasks").param("episodeId", "1").param("overdue", "true")
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void auditoria_registraVitales() throws Exception {
        mvc.perform(post("/vital-sign-records").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"episodeId\":1,\"heartRate\":70}"))
                .andExpect(status().isCreated());

        Integer registros = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE action = 'VITAL_RECORDED'", Integer.class);
        assertThat(registros).isGreaterThanOrEqualTo(1);
    }
}
