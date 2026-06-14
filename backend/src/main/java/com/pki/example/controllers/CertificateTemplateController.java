package com.pki.example.controllers;

import com.pki.example.dto.CertificateTemplateRequest;
import com.pki.example.dto.CertificateTemplateResponse;
import com.pki.example.service.CertificateTemplateService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import javax.validation.Valid;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/templates")
@RequiredArgsConstructor
public class CertificateTemplateController {

    private final CertificateTemplateService templateService;

    @PostMapping
    public ResponseEntity<?> create(Authentication authentication,
                                    @Valid @RequestBody CertificateTemplateRequest request) {
        try {
            CertificateTemplateResponse response = templateService.create(authentication.getName(), request);
            return ResponseEntity.ok(response);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getMyTemplates(Authentication authentication) {
        try {
            List<CertificateTemplateResponse> templates = templateService.getMyTemplates(authentication.getName());
            return ResponseEntity.ok(templates);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/by-issuer")
    public ResponseEntity<?> getByIssuer(@RequestParam String issuerSerial) {
        try {
            List<CertificateTemplateResponse> templates = templateService.getByIssuer(issuerSerial);
            return ResponseEntity.ok(templates);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(Authentication authentication, @PathVariable Long id) {
        try {
            templateService.delete(authentication.getName(), id);
            return ResponseEntity.ok(Map.of("message", "Template deleted"));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
