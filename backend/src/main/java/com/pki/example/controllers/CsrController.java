package com.pki.example.controllers;

import com.pki.example.dto.CsrResponseDto;
import com.pki.example.dto.CsrUploadRequest;
import com.pki.example.service.CsrService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/csr")
@RequiredArgsConstructor
public class CsrController {

    private final CsrService csrService;

    @PostMapping("/upload")
    public ResponseEntity<?> uploadCsr(Authentication authentication,
                                       @RequestBody CsrUploadRequest request) {
        try {
            CsrResponseDto response = csrService.uploadCsr(authentication.getName(), request);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getCsrRequests(Authentication authentication) {
        try {
            List<CsrResponseDto> requests = csrService.getForUser(authentication.getName());
            return ResponseEntity.ok(requests);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
