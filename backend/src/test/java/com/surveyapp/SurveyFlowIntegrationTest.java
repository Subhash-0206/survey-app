package com.surveyapp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Walks the whole product flow: register, build, publish, respond, analyse, export, admin. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class SurveyFlowIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    static String token;
    static String otherToken;
    static long surveyId;
    static String slug;
    static long ratingQ, choiceQ, textQ;
    static long optA, optB;

    private JsonNode json(MvcResult r) throws Exception {
        return om.readTree(r.getResponse().getContentAsString());
    }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder b, String t) {
        return b.header("Authorization", "Bearer " + t).contentType(MediaType.APPLICATION_JSON);
    }

    private String register(String email) throws Exception {
        MvcResult r = mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"name\":\"Test\",\"email\":\"" + email + "\",\"password\":\"password123\"}"))
            .andExpect(status().isOk()).andReturn();
        return json(r).get("accessToken").asText();
    }

    @Test @Order(1)
    void register_login_and_protectedEndpoints() throws Exception {
        token = register("creator@test.dev");
        otherToken = register("other@test.dev");
        mvc.perform(get("/api/v1/surveys")).andExpect(status().isUnauthorized());
        mvc.perform(auth(get("/api/v1/users/me"), token)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"creator@test.dev\",\"password\":\"wrong\"}")).andExpect(status().isUnauthorized());
        // duplicate registration
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"name\":\"T\",\"email\":\"creator@test.dev\",\"password\":\"password123\"}"))
            .andExpect(status().isConflict());
        // validation error carries field errors
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content("{\"name\":\"\",\"email\":\"nope\",\"password\":\"x\"}")).andExpect(status().isBadRequest());
    }

    @Test @Order(2)
    void refreshToken_rotates() throws Exception {
        MvcResult login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"creator@test.dev\",\"password\":\"password123\"}")).andExpect(status().isOk()).andReturn();
        var cookie = login.getResponse().getCookie("refresh_token");
        assertThat(cookie).isNotNull();
        mvc.perform(post("/api/v1/auth/refresh").cookie(cookie)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/refresh").cookie(cookie)).andExpect(status().isUnauthorized()); // reuse rejected
    }

    @Test @Order(3)
    void createSurvey_andQuestions() throws Exception {
        MvcResult cats = mvc.perform(get("/api/v1/categories")).andExpect(status().isOk()).andReturn();
        long catId = json(cats).get(0).get("id").asLong();

        MvcResult r = mvc.perform(auth(post("/api/v1/surveys"), token).content(
            "{\"title\":\"Coffee habits\",\"description\":\"d\",\"categoryId\":" + catId + ",\"tags\":[\"Coffee\"],\"oneResponsePerUser\":false}"))
            .andExpect(status().isCreated()).andReturn();
        surveyId = json(r).get("id").asLong();
        slug = json(r).get("publicSlug").asText();

        // cannot publish an empty survey
        mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/publish"), token)).andExpect(status().isConflict());

        ratingQ = addQuestion("{\"text\":\"Rate it\",\"type\":\"RATING\",\"required\":true,\"config\":{\"max\":5}}");
        JsonNode choice = json(mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/questions"), token).content(
            "{\"text\":\"Favourite\",\"type\":\"SINGLE_CHOICE\",\"required\":true,\"options\":[{\"label\":\"Espresso\"},{\"label\":\"Latte\"}]}"))
            .andExpect(status().isCreated()).andReturn());
        choiceQ = choice.get("id").asLong();
        optA = choice.get("options").get(0).get("id").asLong();
        optB = choice.get("options").get(1).get("id").asLong();
        textQ = addQuestion("{\"text\":\"Comments\",\"type\":\"LONG_TEXT\",\"required\":false}");

        // a choice question needs at least two options
        mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/questions"), token).content(
            "{\"text\":\"Bad\",\"type\":\"DROPDOWN\",\"required\":false,\"options\":[{\"label\":\"Only\"}]}"))
            .andExpect(status().isBadRequest());

        // reorder
        mvc.perform(auth(put("/api/v1/surveys/" + surveyId + "/questions/order"), token)
            .content("{\"ids\":[" + textQ + "," + ratingQ + "," + choiceQ + "]}")).andExpect(status().isOk());
        mvc.perform(auth(put("/api/v1/surveys/" + surveyId + "/questions/order"), token)
            .content("{\"ids\":[" + ratingQ + "," + choiceQ + "]}")).andExpect(status().isBadRequest());
    }

    private long addQuestion(String body) throws Exception {
        return json(mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/questions"), token).content(body))
            .andExpect(status().isCreated()).andReturn()).get("id").asLong();
    }

    @Test @Order(4)
    void ownership_isEnforced() throws Exception {
        mvc.perform(auth(get("/api/v1/surveys/" + surveyId), otherToken)).andExpect(status().isForbidden());
        mvc.perform(auth(delete("/api/v1/surveys/" + surveyId), otherToken)).andExpect(status().isForbidden());
        mvc.perform(auth(get("/api/v1/admin/stats"), token)).andExpect(status().isForbidden());
    }

    @Test @Order(5)
    void unpublishedSurvey_isNotPublic_thenPublish() throws Exception {
        mvc.perform(get("/api/v1/public/surveys/" + slug)).andExpect(status().isNotFound());
        mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/publish"), token)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/surveys/" + slug)).andExpect(status().isOk());
    }

    @Test @Order(6)
    void submitResponses_withValidation() throws Exception {
        // missing required answers
        mvc.perform(post("/api/v1/public/surveys/" + slug + "/responses").contentType(MediaType.APPLICATION_JSON)
            .content("{\"answers\":[]}")).andExpect(status().isBadRequest());
        // invalid rating
        mvc.perform(post("/api/v1/public/surveys/" + slug + "/responses").contentType(MediaType.APPLICATION_JSON)
            .content("{\"answers\":[{\"questionId\":" + ratingQ + ",\"numberValue\":9},{\"questionId\":" + choiceQ
                + ",\"optionIds\":[" + optA + "]}]}")).andExpect(status().isBadRequest());
        submit(5, optA, "Great");
        submit(4, optA, null);
        submit(2, optB, "Meh");
        mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/questions"), token).content(
            "{\"text\":\"New required\",\"type\":\"YES_NO\",\"required\":true}")).andExpect(status().isConflict());
        // optional questions can still be added
        mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/questions"), token).content(
            "{\"text\":\"New optional\",\"type\":\"YES_NO\",\"required\":false}")).andExpect(status().isCreated());
        // questions cannot be deleted once there are responses
        mvc.perform(auth(delete("/api/v1/surveys/" + surveyId + "/questions/" + textQ), token))
            .andExpect(status().isConflict());
    }

    private void submit(int rating, long option, String text) throws Exception {
        String t = text == null ? "" : ",{\"questionId\":" + textQ + ",\"textValue\":\"" + text + "\"}";
        mvc.perform(post("/api/v1/public/surveys/" + slug + "/responses").contentType(MediaType.APPLICATION_JSON)
            .content("{\"answers\":[{\"questionId\":" + ratingQ + ",\"numberValue\":" + rating
                + "},{\"questionId\":" + choiceQ + ",\"optionIds\":[" + option + "]}" + t + "]}"))
            .andExpect(status().isCreated());
    }

    @Test @Order(7)
    void results_summary_perQuestion_andExport() throws Exception {
        JsonNode summary = json(mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/results/summary"), token))
            .andExpect(status().isOk()).andReturn());
        assertThat(summary.get("totalResponses").asLong()).isEqualTo(3);
        assertThat(summary.get("responsesOverTime").size()).isGreaterThanOrEqualTo(1);

        JsonNode rating = json(mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/results/questions/" + ratingQ), token))
            .andExpect(status().isOk()).andReturn());
        assertThat(rating.get("average").asDouble()).isEqualTo(11.0 / 3);

        JsonNode choice = json(mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/results/questions/" + choiceQ), token))
            .andExpect(status().isOk()).andReturn());
        assertThat(choice.get("counts").get(0).get("count").asLong()).isEqualTo(2);
        assertThat(choice.get("counts").get(1).get("count").asLong()).isEqualTo(1);

        JsonNode text = json(mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/results/questions/" + textQ + "?search=gre"), token))
            .andExpect(status().isOk()).andReturn());
        assertThat(text.get("totalTexts").asLong()).isEqualTo(1);

        MvcResult started = mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/responses/export?format=csv"), token))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.request().asyncStarted())
            .andReturn();
        String csv = mvc.perform(asyncDispatch(started)).andExpect(status().isOk()).andReturn()
            .getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        String[] lines = csv.trim().split("\r\n");
        assertThat(lines).hasSize(4); // header + 3 responses
        assertThat(lines[0]).contains("Rate it").contains("Favourite").contains("Comments");
        // other users cannot export
        mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/responses/export"), otherToken))
            .andExpect(status().isForbidden());

        JsonNode page = json(mvc.perform(auth(get("/api/v1/surveys/" + surveyId + "/responses?size=2"), token))
            .andExpect(status().isOk()).andReturn());
        assertThat(page.get("totalElements").asLong()).isEqualTo(3);
        assertThat(page.get("content").size()).isEqualTo(2);
    }

    @Test @Order(8)
    void list_sortByResponseCount_duplicate_template_close_delete() throws Exception {
        JsonNode list = json(mvc.perform(auth(get("/api/v1/surveys?sort=responseCount,desc&q=coffee"), token))
            .andExpect(status().isOk()).andReturn());
        assertThat(list.get("content").get(0).get("responseCount").asLong()).isEqualTo(3);

        JsonNode copy = json(mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/duplicate"), token))
            .andExpect(status().isCreated()).andReturn());
        assertThat(copy.get("status").asText()).isEqualTo("DRAFT");
        assertThat(copy.get("questions").size()).isEqualTo(4);

        JsonNode templates = json(mvc.perform(auth(get("/api/v1/templates"), token)).andExpect(status().isOk()).andReturn());
        assertThat(templates.size()).isGreaterThanOrEqualTo(5);
        long tplId = templates.get(0).get("id").asLong();
        mvc.perform(auth(post("/api/v1/templates/" + tplId + "/use"), token)).andExpect(status().isCreated());

        mvc.perform(auth(post("/api/v1/surveys/" + surveyId + "/close"), token)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/public/surveys/" + slug + "/responses").contentType(MediaType.APPLICATION_JSON)
            .content("{\"answers\":[]}")).andExpect(status().isConflict());

        mvc.perform(auth(delete("/api/v1/surveys/" + surveyId + "/responses"), token)).andExpect(status().isNoContent());
        mvc.perform(auth(delete("/api/v1/surveys/" + surveyId), token)).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/v1/surveys/" + surveyId), token)).andExpect(status().isNotFound());
    }

    @Test @Order(9)
    void admin_canManageUsers() throws Exception {
        MvcResult login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":\"admin@surveyapp.local\",\"password\":\"Admin@12345\"}")).andExpect(status().isOk()).andReturn();
        String adminToken = json(login).get("accessToken").asText();
        mvc.perform(auth(get("/api/v1/admin/stats"), adminToken)).andExpect(status().isOk());
        JsonNode users = json(mvc.perform(auth(get("/api/v1/admin/users?q=other"), adminToken))
            .andExpect(status().isOk()).andReturn());
        long id = users.get("content").get(0).get("id").asLong();
        mvc.perform(auth(put("/api/v1/admin/users/" + id), adminToken).content("{\"enabled\":false}")).andExpect(status().isOk());
        // disabled user's token stops working
        mvc.perform(auth(get("/api/v1/users/me"), otherToken)).andExpect(status().isUnauthorized());
        mvc.perform(auth(get("/api/v1/admin/surveys"), adminToken)).andExpect(status().isOk());
    }
}
