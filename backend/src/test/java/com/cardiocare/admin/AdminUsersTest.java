package com.cardiocare.admin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminUsersTest {

    @Autowired
    MockMvc mvc;

    private String bearer(String user, String pass) throws Exception {
        String response = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + user + "\",\"password\":\"" + pass + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + response.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
    }

    @Test
    void listarUsuariosYRoles_admin200_enfermera403() throws Exception {
        mvc.perform(get("/users").header("Authorization", bearer("admin", "admin123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.username=='medico1')]").exists());

        mvc.perform(get("/roles").header("Authorization", bearer("admin", "admin123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.name=='MEDICO')]").exists());

        mvc.perform(get("/users").header("Authorization", bearer("enfermera1", "enfermera123")))
                .andExpect(status().isForbidden());
    }

    @Test
    void crearUsuario_201_yDuplicado409() throws Exception {
        mvc.perform(post("/users").header("Authorization", bearer("admin", "admin123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"demo_nuevo","password":"demo1234",
                                 "fullName":"Usuario Demo Ficticio","roles":["ENFERMERO"]}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("demo_nuevo"));

        mvc.perform(post("/users").header("Authorization", bearer("admin", "admin123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"demo_nuevo","password":"demo1234",
                                 "fullName":"Otro","roles":["ENFERMERO"]}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void actualizarYDesactivarUsuario_adminOk_enfermera403() throws Exception {
        String admin = bearer("admin", "admin123");
        String created = mvc.perform(post("/users").header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"demo_edit","password":"demo1234",
                                 "fullName":"Usuario Editable","roles":["ENFERMERO"]}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = created.replaceAll(".*\"id\":(\\d+).*", "$1");

        mvc.perform(patch("/users/" + id).header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Usuario Editado","roles":["MEDICO"],"enabled":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Usuario Editado"))
                .andExpect(jsonPath("$.roles[0]").value("MEDICO"));

        mvc.perform(delete("/users/" + id).header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));

        mvc.perform(patch("/users/" + id).header("Authorization", bearer("enfermera1", "enfermera123"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"No","roles":["ENFERMERO"]}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void medico1_loginOk_sinHandoversReceive() throws Exception {
        String body = mvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"medico1\",\"password\":\"medico123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.roles[0]").value("MEDICO"))
                .andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat(body).doesNotContain("handovers:receive");
    }
}
