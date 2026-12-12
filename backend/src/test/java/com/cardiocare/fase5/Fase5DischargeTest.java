package com.cardiocare.fase5;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Fase 5 (relevo A) — alta hospitalaria: documenta el egreso y cierra el episodio
 * (flujo demo §14). Decisión médica: solo MEDICO y ADMIN autorizan; una sola alta
 * por episodio; auditoría de la autorización.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Fase5DischargeTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @PersistenceContext
    EntityManager em;

    private String bearer(String username, String password) throws Exception {
        String response = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + response.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    @Test
    void alta_201_cierraEpisodioAuditaYDevuelveFuentes() throws Exception {
        mvc.perform(post("/care-episodes/1/discharge").header("Authorization", bearer("admin", "admin123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"instructions\":\"Control de herida en 7 días\",\"followUp\":\"Cardiología en 30 días\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.episodeId").value(1))
                .andExpect(jsonPath("$.authorizedBy").isNumber())
                .andExpect(jsonPath("$.authorizedByName").isString())
                .andExpect(jsonPath("$.dischargeDate").isString())
                .andExpect(jsonPath("$.instructions").value("Control de herida en 7 días"))
                .andExpect(jsonPath("$.followUp").value("Cardiología en 30 días"));

        // El cierre del episodio es un UPDATE pendiente de flush: sin commit en el test,
        // el flush manual lo hace visible a las lecturas JDBC crudas.
        em.flush();

        var episodio = jdbc.queryForMap(
                "SELECT status, discharge_date FROM care_episodes WHERE id = 1");
        assertThat(episodio.get("status")).isEqualTo("CLOSED");
        assertThat(episodio.get("discharge_date")).isNotNull();

        Integer auditorias = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE action = 'DISCHARGE_AUTHORIZED' AND entity_id = 1",
                Integer.class);
        assertThat(auditorias).isGreaterThanOrEqualTo(1);
    }

    @Test
    void alta_duplicada_409() throws Exception {
        String token = bearer("admin", "admin123");
        mvc.perform(post("/care-episodes/1/discharge").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/care-episodes/1/discharge").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isConflict());
    }

    @Test
    void alta_episodioInexistente_404() throws Exception {
        mvc.perform(post("/care-episodes/9999/discharge").header("Authorization", bearer("admin", "admin123"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void alta_sinPermiso_403_enfermero() throws Exception {
        mvc.perform(post("/care-episodes/1/discharge").header("Authorization", bearer("enfermera1", "enfermera123"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
    }
}
