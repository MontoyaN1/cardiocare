package com.cardiocare.fase2;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Fase 2 — integración de pacientes y episodios contra la BD real (seed v0).
 * Requiere PostgreSQL arriba: make db-up && make test.
 * Paths relativos al context-path: MockMvc no procesa /api (verificado con curl real).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Fase2PacientesEpisodiosTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EntityManager em;

    private String token() throws Exception {
        String body = """
                {"username":"admin","password":"admin123"}
                """;
        String response = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        return response.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    private String bearer() throws Exception {
        return "Bearer " + token();
    }

    @Test
    void loginValido_devuelveTokenYPerfil() throws Exception {
        mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"admin","password":"admin123"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("admin"))
                .andExpect(jsonPath("$.user.roles[0]").value("ADMIN"));
    }

    @Test
    void loginInvalido_devuelve401() throws Exception {
        mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"mal\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void listaPacientes_contieneSeedPaginada() throws Exception {
        mvc.perform(get("/patients").header("Authorization", bearer()))
                .andExpect(status().isOk())
                // 2 del seed v0 + 1 del dataset demo v2 (V15, fase 5)
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[0].firstName").value("Ana María"))
                .andExpect(jsonPath("$.content[0].documentNumber").value("1000000001"));
    }

    @Test
    void busquedaQ_encuentraPorApellido() throws Exception {
        mvc.perform(get("/patients").param("q", "Torres").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void crearPaciente_devuelve201_yDuplicado409() throws Exception {
        String nuevo = """
                {"documentType":"CC","documentNumber":"1099887766","firstName":"Pedro",
                 "lastName":"Santamaría","birthDate":"1980-01-15","sex":"M"}
                """;
        mvc.perform(post("/patients").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON).content(nuevo))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber());

        mvc.perform(post("/patients").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON).content(nuevo))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").exists())
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    void detallePaciente_200_yInexistente404() throws Exception {
        mvc.perform(get("/patients/1").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastName").value("Torres Gómez"));

        mvc.perform(get("/patients/9999").header("Authorization", bearer()))
                .andExpect(status().isNotFound());
    }

    @Test
    void episodios_seFiltranPorPaciente() throws Exception {
        mvc.perform(get("/care-episodes").param("patientId", "1").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        mvc.perform(get("/care-episodes").param("patientId", "2").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void detalleEpisodio_200_yInexistente404() throws Exception {
        mvc.perform(get("/care-episodes/1").header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.patientId").value(1))
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        mvc.perform(get("/care-episodes/999999").header("Authorization", bearer()))
                .andExpect(status().isNotFound());
    }

    @Test
    void crearEpisodio_201_yPacienteInexistente404() throws Exception {
        mvc.perform(post("/care-episodes").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":1,"admissionDate":"2026-12-07T10:00:00Z"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        mvc.perform(post("/care-episodes").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":9999,"admissionDate":"2026-12-07T10:00:00Z"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void auditoria_registraCreacionDePaciente() throws Exception {
        mvc.perform(post("/patients").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"documentType":"CC","documentNumber":"1099887766","firstName":"Pedro",
                                 "lastName":"Santamaría","birthDate":"1980-01-15","sex":"M"}
                                """))
                .andExpect(status().isCreated());

        Integer registros = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE action = 'PATIENT_CREATED'", Integer.class);
        assertThat(registros).isGreaterThanOrEqualTo(1);
    }

    @Test
    void eliminarEpisodioActivo_204_yCerrado409() throws Exception {
        String created = mvc.perform(post("/care-episodes").header("Authorization", bearer())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"patientId":1,"admissionDate":"2026-12-07T10:00:00Z"}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long id = Long.parseLong(created.replaceAll(".*\"id\":(\\d+).*", "$1"));

        mvc.perform(delete("/care-episodes/" + id).header("Authorization", bearer()))
                .andExpect(status().isNoContent());
        em.flush();

        Integer remaining = jdbc.queryForObject(
                "SELECT count(*) FROM care_episodes WHERE id = ?", Integer.class, id);
        assertThat(remaining).isZero();

        Integer audit = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE action = 'EPISODE_DELETED' AND entity_id = ?",
                Integer.class, id);
        assertThat(audit).isGreaterThanOrEqualTo(1);

        // Episodio CLOSED del seed (paciente 2 tiene al menos uno cerrado en V2)
        Long closedId = jdbc.queryForObject(
                "SELECT id FROM care_episodes WHERE status = 'CLOSED' ORDER BY id LIMIT 1", Long.class);
        assertThat(closedId).isNotNull();
        mvc.perform(delete("/care-episodes/" + closedId).header("Authorization", bearer()))
                .andExpect(status().isConflict());
    }
}
