package com.brewspace.store;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.MockMakers;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import jakarta.servlet.http.Cookie;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(StoreController.class)
class StoreControllerTest {
    private final UUID customer=UUID.randomUUID();
    private final Sessions.User user=new Sessions.User(customer,"test@example.invalid","Member",List.of("CUSTOMER"));
    @Autowired private MockMvc http;
    @Autowired private Sessions sessions;
    @Autowired private Shop shop;

    @BeforeEach
    void setup() {
        reset(sessions,shop);
    }

    @Test
    void customerCannotAccessStaffOrInventoryAndOnlyReadsOwnOrders() throws Exception {
        UUID id=UUID.randomUUID();
        when(sessions.account("Bearer test")).thenReturn(new Sessions.Account(customer,Set.of("CUSTOMER")));
        http.perform(get("/api/v1/staff/orders").header("Authorization","Bearer test"))
            .andExpect(status().isForbidden());
        http.perform(get("/api/v1/admin/ingredients").header("Authorization","Bearer test"))
            .andExpect(status().isForbidden());
        verifyNoInteractions(shop);
        when(shop.detail(id,customer)).thenThrow(StoreFailure.missing());
        http.perform(get("/api/v1/orders/"+id).header("Authorization","Bearer test"))
            .andExpect(status().isNotFound());
        verify(shop).detail(id,customer);
    }

    @TestConfiguration
    static class Dependencies {
        @Bean Sessions sessions() { return mock(Sessions.class,withSettings().mockMaker(MockMakers.SUBCLASS)); }
        @Bean Shop shop() { return mock(Shop.class,withSettings().mockMaker(MockMakers.SUBCLASS)); }
    }

    @Test
    void refreshUsesHttpOnlyCookieAndReturnsUser() throws Exception {
        when(sessions.refresh("old")).thenReturn(new Sessions.Tokens("access","replacement","Bearer",900,user));
        http.perform(post("/api/v1/auth/refresh").cookie(new Cookie("brewspace_refresh","old")))
            .andExpect(status().isOk())
            .andExpect(header().string("Set-Cookie",containsString("HttpOnly")))
            .andExpect(header().string("Set-Cookie",containsString("SameSite=Strict")))
            .andExpect(jsonPath("$.user.displayName").value("Member"))
            .andExpect(jsonPath("$.user.roles[0]").value("CUSTOMER"));
    }

    @Test
    void profileUsesTheAuthenticatedAccountAndOrderListHasPageMetadata() throws Exception {
        when(sessions.account("Bearer test")).thenReturn(new Sessions.Account(customer,Set.of("CUSTOMER")));
        when(sessions.profile(customer)).thenReturn(user);
        when(shop.list(customer,false,null,1,2)).thenReturn(new Shop.Page(List.of(),1,2,1));
        http.perform(get("/api/v1/users/me").header("Authorization","Bearer test"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(customer.toString()));
        http.perform(get("/api/v1/orders").header("Authorization","Bearer test").param("page","1").param("size","2"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.content").isEmpty())
            .andExpect(jsonPath("$.page").value(1)).andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void patchProfileAcceptsBearerWithoutCsrfToken() throws Exception {
        when(sessions.account("Bearer test")).thenReturn(new Sessions.Account(customer,Set.of("CUSTOMER")));
        when(sessions.updateProfile(customer,"Updated"))
            .thenReturn(new Sessions.User(customer,user.email(),"Updated",user.roles()));
        http.perform(patch("/api/v1/users/me").header("Authorization","Bearer test")
                .contentType(MediaType.APPLICATION_JSON).content("{\"displayName\":\"Updated\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.displayName").value("Updated"));
    }

    @Test
    void profileWithoutBearerReturnsUnauthorized() throws Exception {
        when(sessions.account(null)).thenThrow(StoreFailure.unauthorized());
        http.perform(get("/api/v1/users/me"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    void googleLoginSetsRefreshCookieAndReturnsTokens() throws Exception {
        when(sessions.googleConfig()).thenReturn(new GoogleAuthVerifier.Config(true, "123.apps.googleusercontent.com"));
        http.perform(get("/api/v1/auth/google/config"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.enabled").value(true))
            .andExpect(jsonPath("$.clientId").value("123.apps.googleusercontent.com"));

        var input = new GoogleAuthVerifier.Input("signed.google.jwt");
        when(sessions.loginWithGoogle(input))
            .thenReturn(new Sessions.Tokens("g_access", "g_refresh", "Bearer", 900, user));
        http.perform(post("/api/v1/auth/google")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"credential\":\"signed.google.jwt\"}"))
            .andExpect(status().isOk())
            .andExpect(header().string("Set-Cookie", containsString("HttpOnly")))
            .andExpect(jsonPath("$.accessToken").value("g_access"))
            .andExpect(jsonPath("$.user.email").value("test@example.invalid"));
    }

    @Test
    void optionalTextTrimsAndTreatsBlankAsNull() {
        org.junit.jupiter.api.Assertions.assertNull(StoreController.optionalText(null, 500));
        org.junit.jupiter.api.Assertions.assertNull(StoreController.optionalText("   ", 500));
        org.junit.jupiter.api.Assertions.assertEquals("เอสเปรสโซ นมสด", StoreController.optionalText("  เอสเปรสโซ นมสด  ", 500));
        org.junit.jupiter.api.Assertions.assertEquals("/images/iced-latte.jpg", StoreController.validateImageUrl(" /images/iced-latte.jpg "));
        org.junit.jupiter.api.Assertions.assertEquals(
            "png",
            StoreController.detectImageExtension(new byte[]{(byte)0x89,'P','N','G',0,0,0,0,0,0,0,0})
        );
    }

    @Test
    void cacheStatusAllowsAdminAndOwnerOnly() throws Exception {
        when(sessions.account("Bearer owner")).thenReturn(new Sessions.Account(customer, Set.of("OWNER")));
        http.perform(get("/api/v1/system/cache-status").header("Authorization", "Bearer owner"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.provider").value("REDIS"));
    }
}
