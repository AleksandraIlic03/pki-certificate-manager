package com.pki.example.controllers;

import com.pki.example.dto.*;
import com.pki.example.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }


    // Korak 1 login (public): verifikuje TOTP kod + temp token, vraća pravi JWT
    @PostMapping("/2fa/login")
    public ResponseEntity<LoginResponse> totpLogin(@Valid @RequestBody TotpLoginRequest request) {
        LoginResponse response = authService.verifyTotpAndLogin(request);
        return ResponseEntity.ok(response);
    }

    // Setup: inicira TOTP setup i vraća QR kod URL (zahteva autentikaciju)
    @PostMapping("/2fa/setup")
    public ResponseEntity<TotpSetupResponse> setup2fa(@AuthenticationPrincipal String email) {
        TotpSetupResponse response = authService.initiate2faSetup(email);
        return ResponseEntity.ok(response);
    }

    // Enable: potvrdjuje setup unosom prvog koda (zahteva autentikaciju)
    @PostMapping("/2fa/enable")
    public ResponseEntity<Map<String, String>> enable2fa(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody TotpCodeRequest request) {
        authService.enable2fa(email, request.getCode());
        return ResponseEntity.ok(Map.of("message", "2FA has been enabled successfully."));
    }

    // Disable: isključuje 2FA nakon verifikacije koda (zahteva autentikaciju)
    @PostMapping("/2fa/disable")
    public ResponseEntity<Map<String, String>> disable2fa(
            @AuthenticationPrincipal String email,
            @Valid @RequestBody TotpCodeRequest request) {
        authService.disable2fa(email, request.getCode());
        return ResponseEntity.ok(Map.of("message", "2FA has been disabled successfully."));
    }

    // Status: vraća da li je 2FA uključen (zahteva autentikaciju)
    @GetMapping("/2fa/status")
    public ResponseEntity<Map<String, Boolean>> status2fa(@AuthenticationPrincipal String email) {
        boolean enabled = authService.get2faStatus(email);
        return ResponseEntity.ok(Map.of("enabled", enabled));
    }
}
