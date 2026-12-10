package com.cardiocare.fase6;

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
 * Fase 6 — proxy CardioCare AI contra el servicio FastAPI real.
 * Requiere: make ai-up && make test (igual que los demás requieren PostgreSQL).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Fase6AiTest {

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
    void resumen_200_conSeccionesConFuente() throws Exception {
        mvc.perform(post("/ai/episodes/1/summary").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.generator").exists())
                .andExpect(jsonPath("$.episodeId").value(1))
                .andExpect(jsonPath("$.sections").isNotEmpty())
                .andExpect(jsonPath("$.sections[0].title").exists())
                .andExpect(jsonPath("$.sections[0].items[0].text").exists())
                .andExpect(jsonPath("$.sections[0].items[0].source.table").isString())
                .andExpect(jsonPath("$.sections[0].items[0].source.id").isNumber());

        Integer solicitudes = jdbc.queryForObject(
                "SELECT count(*) FROM ai_requests WHERE status = 'OK'", Integer.class);
        assertThat(solicitudes).isGreaterThanOrEqualTo(1);
    }

    @Test
    void resumen_episodioInexistente_404() throws Exception {
        mvc.perform(post("/ai/episodes/9999/summary").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isNotFound());
    }
}
