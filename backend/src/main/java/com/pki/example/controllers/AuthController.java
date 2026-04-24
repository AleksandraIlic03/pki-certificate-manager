package com.pki.example.controllers;

import com.pki.example.dto.LoginRequest;
import com.pki.example.dto.LoginResponse;
import com.pki.example.dto.RegisterRequest;
import com.pki.example.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import lombok.RequiredArgsConstructor;

import javax.validation.Valid;
import java.net.URI;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    // POST /api/auth/register
    // Validiramo input, kreiramo korisnika, šaljemo aktivacioni email
    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@RequestBody RegisterRequest request) {
        authService.register(request);
        return ResponseEntity.ok(Map.of(
                "message", "Registracija uspešna. Proverite email za aktivacioni link."
        ));
    }

    // GET /api/auth/activate?token=RAW_TOKEN
    // Aktivira nalog ako je token validan, neiskorišćen i nije istekao.
    @GetMapping("/activate")
    public ResponseEntity<Map<String, String>> activate(@RequestParam String token) {
        String decodedToken = java.net.URLDecoder.decode(token, java.nio.charset.StandardCharsets.UTF_8);
        authService.activateAccount(decodedToken);
        return ResponseEntity.ok(Map.of("message", "Nalog je uspešno aktiviran."));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }
}
