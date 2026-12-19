package com.brewspace;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:catalog;MODE=PostgreSQL",
    "spring.flyway.enabled=false",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "brewspace.redis.enabled=false"
})
@Import(CatalogTest.FailingEndpoint.class)
class CatalogTest {
    static final String PATH = "/api/v1/products";
    static final UUID ID = UUID.fromString("00000000-0000-0000-0000-000000000001");

    @Autowired TestRestTemplate http;
    @Autowired JdbcTemplate db;

    @BeforeEach
    void seed() {
        db.execute("create table if not exists categories(id uuid primary key,name varchar)");
        db.execute("create table if not exists product_variants(id uuid,product_id uuid,name varchar,price decimal(10,2),available boolean)");
        db.execute("create table if not exists product_option_groups(product_id uuid,group_id uuid)");
        db.execute("create table if not exists option_groups(id uuid,name varchar,min_choices int,max_choices int)");
        db.execute("create table if not exists option_values(id uuid,group_id uuid,name varchar,extra_price decimal(10,2))");
        db.update("delete from products");
        db.update("insert into products(id,name,description,price,available) values (?,?,?,?,?)",
                ID, "ลาเต้", "นมสด", new java.math.BigDecimal("85.25"), false);
    }

    JsonNode get(String suffix, int status) {
        var result = http.getForEntity(PATH + suffix, JsonNode.class);
        assertThat(result.getStatusCode().value()).isEqualTo(status);
        return result.getBody();
    }

    @Test
    void guestCanReadMatchingListAndDetail() {
        var menu = get("", 200);
        assertThat(menu.required("page").intValue()).isZero();
        assertThat(menu.required("size").intValue()).isEqualTo(20);
        assertThat(menu.required("totalElements").longValue()).isOne();
        var item = get("/" + ID, 200);
        assertThat(menu.at("/content/0")).isEqualTo(item);
        assertThat(item.required("variants").isArray()).isTrue();
        assertThat(item.required("optionGroups").isArray()).isTrue();
        assertThat(item.required("id").textValue()).isEqualTo(ID.toString());
        assertThat(item.required("name").textValue()).isEqualTo("ลาเต้");
        assertThat(item.required("description").textValue()).isEqualTo("นมสด");
        assertThat(item.required("price").numberValue().doubleValue()).isEqualTo(85.25);
        assertThat(item.required("available").isBoolean()).isTrue();
        assertThat(item.required("available").booleanValue()).isFalse();
    }

    @Test
    void emptyPagesRetainTotal() {
        var page = get("?page=1&size=1", 200);
        assertThat(page.required("content").isEmpty()).isTrue();
        assertThat(page.required("totalElements").longValue()).isOne();
        db.update("delete from products");
        assertThat(get("", 200).required("totalElements").longValue()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"?page=-1", "?size=101", "?size=0", "?page=x", "?page=2147483647", "/bad", "/1-1-1-1-1"})
    void rejectsInvalidArguments(String suffix) {
        var error = get(suffix, 400);
        assertThat(error.required("fieldErrors").size()).isOne();
        assertThat(error.required("code").textValue()).isEqualTo("INVALID_ARGUMENT");
    }

    @Test
    void missingProduct() {
        var error = get("/" + UUID.randomUUID(), 404);
        assertThat(error.required("code").textValue()).isEqualTo("PRODUCT_NOT_FOUND");
        assertThat(error.required("message").textValue()).isNotBlank();
        assertThat(error.required("fieldErrors").isObject()).isTrue();
        UUID.fromString(error.required("traceId").textValue());
    }

    @Test
    void guestCannotWrite() {
        assertThat(http.postForEntity(PATH, "{}", String.class).getStatusCode().value()).isEqualTo(403);
    }

    @Test
    void guestCannotRequestInternalErrorRouteDirectly() {
        assertThat(http.getForEntity("/error", String.class).getStatusCode().value()).isEqualTo(403);
    }

    @Test
    void cartRequiresBearerSession() {
        var response = http.getForEntity("/api/v1/cart", JsonNode.class);
        assertThat(response.getStatusCode().value()).isEqualTo(401);
        assertThat(response.getBody().required("code").textValue()).isEqualTo("UNAUTHENTICATED");
    }

    @Test
    void internalErrorDispatchPreservesServerError() {
        assertThat(get("/test-server-error", 500).required("status").intValue()).isEqualTo(500);
    }

    @RestController
    static class FailingEndpoint {
        @GetMapping(PATH + "/test-server-error")
        void fail() {
            throw new IllegalStateException("Simulated server error");
        }
    }
}
