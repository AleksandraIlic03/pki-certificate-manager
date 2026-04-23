package com.pki.example.controllers;

import com.pki.example.dto.RegisterRequest;
import com.pki.example.service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import lombok.RequiredArgsConstructor;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthConroller {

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
        authService.activateAccount(token);
        return ResponseEntity.ok(Map.of(
                "message", "Nalog je uspešno aktiviran. Možete se prijaviti."
        ));
    }
}
