package com.brewspace;

import jakarta.servlet.DispatcherType;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpMethod;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
public class BrewSpaceApplication {
    public static void main(String[] args) {
        SpringApplication.run(BrewSpaceApplication.class, args);
    }

    @Bean
    SecurityFilterChain catalogAccess(HttpSecurity http) throws Exception {
        return http.csrf(csrf -> csrf.ignoringRequestMatchers(
                new AntPathRequestMatcher("/api/v1/auth/**"), new AntPathRequestMatcher("/api/v1/cart/**"),
                new AntPathRequestMatcher("/api/v1/orders/**"), new AntPathRequestMatcher("/api/v1/staff/**"),
                new AntPathRequestMatcher("/api/v1/admin/**"), new AntPathRequestMatcher("/api/v1/users/**")))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(access -> access
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/products", "/api/v1/products/*", "/api/v1/media/*").permitAll()
                .requestMatchers("/api/v1/auth/**", "/api/v1/cart/**", "/api/v1/orders/**",
                        "/api/v1/staff/**", "/api/v1/admin/**", "/api/v1/owner/**", "/api/v1/categories",
                        "/api/v1/users/**", "/api/v1/system/**").permitAll()
                .anyRequest().denyAll()).build();
    }
}
