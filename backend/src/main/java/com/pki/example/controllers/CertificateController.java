package com.pki.example.controllers;

import com.pki.example.certificates.CertificateExample;
import com.pki.example.data.Certificate;
import com.pki.example.dto.CertificateResponseDto;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import com.pki.example.repository.UserRepository;
import com.pki.example.service.CertificateService;
import com.pki.example.service.KeyStoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/certificates")
@RequiredArgsConstructor
public class CertificateController {

    private final CertificateExample certificateExample;
    private final KeyStoreService keyStoreService;
    private final UserRepository userRepository;
    private final CertificateRecordRepository certificateRecordRepository;
    private final CertificateService certificateService;

    @PostMapping("/root")
    public ResponseEntity<Map<String, Object>> createRootCertificate(Authentication authentication) {
        try {
            User admin = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));

            Certificate rootCert = certificateExample.getRootCertificate();

            CertificateRecord record = keyStoreService.storeCACertificate(
                    rootCert, admin, CertificateType.ROOT, null);

            return ResponseEntity.ok(Map.of(
                    "message", "Root certificate created and stored successfully",
                    "serialNumber", record.getSerialNumber(),
                    "commonName", record.getCommonName(),
                    "keystorePath", record.getKeystorePath()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/ca")
    public ResponseEntity<?> getCaCertificates() {
        try {
            List<Map<String, Object>> result = certificateRecordRepository.findByRevokedFalse()
                    .stream()
                    .filter(r -> r.getCertificateType() == CertificateType.ROOT ||
                            r.getCertificateType() == CertificateType.INTERMEDIATE)
                    .map(r -> {
                        Map<String, Object> m = new HashMap<>();
                        m.put("serialNumber", r.getSerialNumber());
                        m.put("commonName", r.getCommonName());
                        m.put("certificateType", r.getCertificateType().name());
                        m.put("validTo", r.getValidTo().toString());
                        return m;
                    })
                    .collect(Collectors.toList());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/root")
    public ResponseEntity<?> getRootCertificate(Authentication authentication) {
        try {
            var roots = certificateRecordRepository.findByCertificateType(CertificateType.ROOT);
            if (roots.isEmpty()) {
                return ResponseEntity.ok(Map.of("exists", false));
            }
            CertificateRecord record = roots.get(0);
            return ResponseEntity.ok(Map.of(
                    "exists", true,
                    "serialNumber", record.getSerialNumber(),
                    "commonName", record.getCommonName(),
                    "keystorePath", record.getKeystorePath(),
                    "validFrom", record.getValidFrom().toString(),
                    "validTo", record.getValidTo().toString(),
                    "revoked", record.isRevoked()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<?> getCertificates(Authentication authentication) {
        try {
            List<CertificateResponseDto> certs = certificateService.getCertificatesForUser(authentication.getName());
            return ResponseEntity.ok(certs);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{serialNumber}")
    public ResponseEntity<?> getCertificateBySerial(@PathVariable String serialNumber,
                                                    Authentication authentication) {
        try {
            CertificateResponseDto cert = certificateService.getCertificateBySerial(
                    authentication.getName(), serialNumber);
            return ResponseEntity.ok(cert);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}