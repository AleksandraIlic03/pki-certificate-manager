package com.pki.example.config;

import com.pki.example.service.ActiveSessionService;
import com.pki.example.service.AuditLogService;
import com.pki.example.service.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.servlet.FilterChain;
import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtService jwtService;
    private final AuditLogService auditLogService;
    private final ActiveSessionService activeSessionService;

    @Value("${keycloak.jwks-uri}")
    private String keycloakJwksUri;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public JwtDecoder keycloakJwtDecoder() {
        return NimbusJwtDecoder
                .withJwkSetUri(keycloakJwksUri)
                .build();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .cors()
                .and()
                .csrf(csrf -> csrf.disable())
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'self'; " +
                                "script-src 'self'; " +
                                "style-src 'self' 'unsafe-inline'; " +
                                "img-src 'self' data:; " +
                                "font-src 'self'; " +
                                "object-src 'none'; " +
                                "frame-ancestors 'none'; " +
                                "base-uri 'self'; " +
                                "form-action 'self'"
                        ))
                        .frameOptions().deny()
                        .contentTypeOptions()
                        .and()
                        .httpStrictTransportSecurity()
                                .maxAgeInSeconds(31536000)
                                .includeSubDomains(true)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                new AntPathRequestMatcher("/api/auth/register"),
                                new AntPathRequestMatcher("/api/auth/activate"),
                                new AntPathRequestMatcher("/api/auth/login"),
                                new AntPathRequestMatcher("/api/auth/2fa/login"),
                                new AntPathRequestMatcher("/api/auth/forgot-password"),
                                new AntPathRequestMatcher("/api/auth/reset-password"),
                                new AntPathRequestMatcher("/api/crl/**")
                        ).permitAll()
                        .anyRequest().authenticated()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            auditLogService.logUnauthorizedAccess(
                                    clientIp(request),
                                    request.getRequestURI(),
                                    authException.getMessage()
                            );
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                            response.getWriter().write("{\"error\":\"Authentication required\"}");
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            String actor = request.getUserPrincipal() != null
                                    ? request.getUserPrincipal().getName()
                                    : "UNKNOWN";
                            auditLogService.logAccessDenied(
                                    actor,
                                    clientIp(request),
                                    request.getRequestURI()
                            );
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                            response.getWriter().write("{\"error\":\"Access denied\"}");
                        })
                )
                .addFilterBefore(jwtAuthFilter(), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public OncePerRequestFilter jwtAuthFilter() {
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest request,
                                            HttpServletResponse response,
                                            FilterChain chain)
                    throws ServletException, IOException {

                String authHeader = request.getHeader("Authorization");

                if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                    chain.doFilter(request, response);
                    return;
                }

                String token = authHeader.substring(7);

                // Prvo pokušaj kao Keycloak token
                if (tryKeycloakAuth(token, request)) {
                    chain.doFilter(request, response);
                    return;
                }

                // Zatim pokušaj kao naš custom JWT
                if (!jwtService.isTokenValid(token)) {
                    auditLogService.logInvalidToken(clientIp(request), request.getRequestURI());
                    chain.doFilter(request, response);
                    return;
                }

                if (jwtService.isTempToken(token)) {
                    auditLogService.logInvalidToken(clientIp(request), request.getRequestURI());
                    chain.doFilter(request, response);
                    return;
                }

                String jti = jwtService.extractJti(token);
                if (jti != null && !activeSessionService.isSessionValid(jti)) {
                    auditLogService.logInvalidToken(clientIp(request), request.getRequestURI());
                    chain.doFilter(request, response);
                    return;
                }

                if (jti != null) {
                    activeSessionService.touchSession(jti);
                }

                String email = jwtService.extractEmail(token);
                String role = jwtService.extractClaims(token).get("role", String.class);

                UsernamePasswordAuthenticationToken auth =
                        new UsernamePasswordAuthenticationToken(
                                email,
                                null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role))
                        );

                SecurityContextHolder.getContext().setAuthentication(auth);
                chain.doFilter(request, response);
            }

            private boolean tryKeycloakAuth(String token, HttpServletRequest request) {
                try {
                    org.springframework.security.oauth2.jwt.Jwt jwt =
                            keycloakJwtDecoder().decode(token);

                    String email = jwt.getClaimAsString("email");
                    if (email == null) email = jwt.getClaimAsString("preferred_username");

                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(
                                    email,
                                    null,
                                    List.of(new SimpleGrantedAuthority("ROLE_USER"))
                            );

                    SecurityContextHolder.getContext().setAuthentication(auth);
                    auditLogService.logLoginSuccess(email + " [keycloak]");
                    return true;
                } catch (Exception e) {
                    return false;
                }
            }
        };
    }

    private static String clientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}