package com.pki.example.controllers;

import com.pki.example.dto.CsrResponseDto;
import com.pki.example.dto.CsrUploadRequest;
import com.pki.example.model.Role;
import com.pki.example.repository.UserRepository;
import com.pki.example.service.AuditLogService;
import com.pki.example.service.CsrService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import javax.validation.Valid;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/csr")
@RequiredArgsConstructor
public class CsrController {

    private final CsrService csrService;
    private final AuditLogService auditLogService;
    private final UserRepository userRepository;

    private boolean isUser(Authentication authentication) {
        return userRepository.findByEmail(authentication.getName())
                .map(u -> u.getRole() == Role.USER)
                .orElse(false);
    }

    @PostMapping("/upload")
    public ResponseEntity<?> uploadCsr(Authentication authentication,
                                       @Valid @RequestBody CsrUploadRequest request) {
        if (!isUser(authentication))
            return ResponseEntity.status(403).body(Map.of("error", "Pristup dozvoljen samo EE korisnicima."));
        try {
            CsrResponseDto response = csrService.uploadCsr(authentication.getName(), request);
            auditLogService.logCsrUploaded(authentication.getName(), response.getId(), response.getCommonName());
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getCsrRequests(Authentication authentication) {
        if (!isUser(authentication))
            return ResponseEntity.status(403).body(Map.of("error", "Pristup dozvoljen samo EE korisnicima."));
        try {
            List<CsrResponseDto> requests = csrService.getForUser(authentication.getName());
            return ResponseEntity.ok(requests);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingCsrs(Authentication authentication) {
        try {
            List<CsrResponseDto> requests = csrService.getPendingCsrs(authentication.getName());
            return ResponseEntity.ok(requests);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<?> approveCsr(Authentication authentication,
                                        @PathVariable Long id) {
        try {
            CsrResponseDto response = csrService.approveCsr(authentication.getName(), id);
            auditLogService.logCsrApproved(authentication.getName(), id);
            return ResponseEntity.ok(response);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<?> rejectCsr(Authentication authentication,
                                       @PathVariable Long id) {
        try {
            CsrResponseDto response = csrService.rejectCsr(authentication.getName(), id);
            auditLogService.logCsrRejected(authentication.getName(), id, "Rejected by " + authentication.getName());
            return ResponseEntity.ok(response);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}