package com.pki.example.controllers;

import com.pki.example.dto.PasswordEntryRequest;
import com.pki.example.dto.PasswordEntryResponse;
import com.pki.example.dto.PasswordShareRequest;
import com.pki.example.dto.PasswordShareResponse;
import com.pki.example.dto.RegisterPublicKeyRequest;
import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.UserRepository;
import com.pki.example.service.PasswordManagerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import javax.validation.Valid;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/password-manager")
@RequiredArgsConstructor
public class PasswordManagerController {

    private final PasswordManagerService passwordManagerService;
    private final UserRepository userRepository;

    private boolean isUser(Authentication authentication) {
        return userRepository.findByEmail(authentication.getName())
                .map(u -> u.getRole() == Role.USER)
                .orElse(false);
    }

    private static final ResponseEntity<?> FORBIDDEN =
            ResponseEntity.status(403).body(Map.of("error", "Pristup dozvoljen samo EE korisnicima."));

    @PostMapping
    public ResponseEntity<?> saveEntry(Authentication authentication,
                                       @Valid @RequestBody PasswordEntryRequest request) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            PasswordEntryResponse response = passwordManagerService.save(authentication.getName(), request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getEntries(Authentication authentication) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            List<PasswordEntryResponse> entries = passwordManagerService.getAllForUser(authentication.getName());
            return ResponseEntity.ok(entries);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteEntry(Authentication authentication, @PathVariable Long id) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            passwordManagerService.delete(authentication.getName(), id);
            return ResponseEntity.ok(Map.of("message", "Entry deleted successfully"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/register-public-key")
    public ResponseEntity<?> registerPublicKey(Authentication authentication,
                                               @Valid @RequestBody RegisterPublicKeyRequest body) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            passwordManagerService.registerPublicKey(authentication.getName(), body.getPublicKeyPem());
            return ResponseEntity.ok(Map.of("message", "Public key registered"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/public-key")
    public ResponseEntity<?> getPublicKey(@RequestParam String email, Authentication authentication) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            String key = passwordManagerService.getPublicKey(email);
            return ResponseEntity.ok(Map.of("publicKeyPem", key));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/{id}/share")
    public ResponseEntity<?> shareEntry(Authentication authentication,
                                        @PathVariable Long id,
                                        @Valid @RequestBody PasswordShareRequest request) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            passwordManagerService.share(authentication.getName(), id, request);
            return ResponseEntity.ok(Map.of("message", "Password shared successfully"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/shared-with-me")
    public ResponseEntity<?> getSharedWithMe(Authentication authentication) {
        if (!isUser(authentication)) return FORBIDDEN;
        try {
            List<PasswordShareResponse> shares = passwordManagerService.getSharedWithMe(authentication.getName());
            return ResponseEntity.ok(shares);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
