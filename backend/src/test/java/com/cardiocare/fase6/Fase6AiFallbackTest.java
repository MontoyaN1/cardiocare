package com.cardiocare.fase6;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * RNF-12: con el servicio IA caído (puerto sin listener), el endpoint responde
 * controladamente con status UNAVAILABLE y el resto del sistema sigue funcionando.
 * Usa otro puerto para forzar rechazo inmediato de conexión.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@TestPropertySource(properties = "ai.service.base-url=http://127.0.0.1:1")
class Fase6AiFallbackTest {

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
    void resumen_servicioCaido_statusUnavailable_yQuedaRegistrado() throws Exception {
        mvc.perform(post("/ai/episodes/1/summary").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.message").exists());

        Integer degradadas = jdbc.queryForObject(
                "SELECT count(*) FROM ai_requests WHERE status = 'DEGRADED'", Integer.class);
        assertThat(degradadas).isGreaterThanOrEqualTo(1);
    }
}
