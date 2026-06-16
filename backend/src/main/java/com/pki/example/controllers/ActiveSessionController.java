package com.pki.example.controllers;

import com.pki.example.dto.ActiveSessionResponse;
import com.pki.example.service.ActiveSessionService;
import com.pki.example.service.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth/sessions")
@RequiredArgsConstructor
public class ActiveSessionController {

    private final ActiveSessionService activeSessionService;
    private final JwtService jwtService;

    @GetMapping
    public ResponseEntity<List<ActiveSessionResponse>> getSessions(
            @AuthenticationPrincipal String email,
            HttpServletRequest request) {

        String currentJti = extractJtiFromRequest(request);
        return ResponseEntity.ok(activeSessionService.getSessionsForUser(email, currentJti));
    }

    @DeleteMapping("/{jti}")
    public ResponseEntity<Map<String, String>> revokeSession(
            @PathVariable String jti,
            @AuthenticationPrincipal String email) {

        activeSessionService.revokeSession(jti, email);
        return ResponseEntity.ok(Map.of("message", "Session revoked successfully."));
    }

    private String extractJtiFromRequest(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                return jwtService.extractJti(authHeader.substring(7));
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }
}
