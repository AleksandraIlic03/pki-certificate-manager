package com.pki.example.controllers;

import com.pki.example.dto.PasswordEntryRequest;
import com.pki.example.dto.PasswordEntryResponse;
import com.pki.example.service.PasswordManagerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/password-manager")
@RequiredArgsConstructor
public class PasswordManagerController {

    private final PasswordManagerService passwordManagerService;

    @PostMapping
    public ResponseEntity<?> saveEntry(Authentication authentication,
                                       @RequestBody PasswordEntryRequest request) {
        try {
            PasswordEntryResponse response = passwordManagerService.save(authentication.getName(), request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getEntries(Authentication authentication) {
        try {
            List<PasswordEntryResponse> entries = passwordManagerService.getAllForUser(authentication.getName());
            return ResponseEntity.ok(entries);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteEntry(Authentication authentication, @PathVariable Long id) {
        try {
            passwordManagerService.delete(authentication.getName(), id);
            return ResponseEntity.ok(Map.of("message", "Entry deleted successfully"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
