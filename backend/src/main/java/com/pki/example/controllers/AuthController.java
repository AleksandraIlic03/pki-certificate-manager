package com.pki.example.controllers;

import com.pki.example.dto.*;
import com.pki.example.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import javax.validation.Valid;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
        return ResponseEntity.ok(Map.of("message", "Check your email to activate your account."));
    }

    @GetMapping("/activate")
    public ResponseEntity<Map<String, String>> activate(@RequestParam String token) {
        String decodedToken = java.net.URLDecoder.decode(token, java.nio.charset.StandardCharsets.UTF_8);
        authService.activateAccount(decodedToken);
        return ResponseEntity.ok(Map.of("message", "Account is successfully activate."));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request,
                                               HttpServletRequest httpRequest) {
        LoginResponse response = authService.login(request, clientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(response);
    }

    @PostMapping("/2fa/login")
    public ResponseEntity<LoginResponse> totpLogin(@Valid @RequestBody TotpLoginRequest request,
                                                   HttpServletRequest httpRequest) {
        LoginResponse response = authService.verifyTotpAndLogin(request, clientIp(httpRequest), httpRequest.getHeader("User-Agent"));
        return ResponseEntity.ok(response);
    }

  
    @PostMapping("/2fa/setup")
    public ResponseEntity<TotpSetupResponse> setup2fa(@AuthenticationPrincipal String email) {
        TotpSetupResponse response = authService.initiate2faSetup(email);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/2fa/enable")
    public ResponseEntity<Map<String, String>> enable2fa(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody TotpCodeRequest request) {
        authService.enable2fa(email, request.getCode());
        return ResponseEntity.ok(Map.of("message", "2FA has been enabled successfully."));
    }

    @PostMapping("/2fa/disable")
    public ResponseEntity<Map<String, String>> disable2fa(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody TotpCodeRequest request) throws Exception {
        authService.disable2fa(email, request.getCode());
        return ResponseEntity.ok(Map.of("message", "2FA has been disabled successfully."));
    }

  
    @GetMapping("/2fa/status")
    public ResponseEntity<Map<String, Boolean>> status2fa(@AuthenticationPrincipal String email) {
        boolean enabled = authService.get2faStatus(email);
        return ResponseEntity.ok(Map.of("enabled", enabled));
    }

    
    @PostMapping("/change-password")
    public ResponseEntity<Map<String, String>> changeFirstPassword(
            @AuthenticationPrincipal String email,
            @RequestBody Map<String, String> body) {
        String newPassword = body.get("newPassword");
        authService.changeFirstPassword(email, newPassword);
        return ResponseEntity.ok(Map.of("message", "Lozinka uspešno promenjena."));
    }

    @GetMapping("/keycloak/me")
    public ResponseEntity<Map<String, String>> keycloakMe(@AuthenticationPrincipal String email) {
        return ResponseEntity.ok(Map.of(
                "email", email != null ? email : "",
                "role", "USER",
                "source", "keycloak"
        ));
    }

    private static String clientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
