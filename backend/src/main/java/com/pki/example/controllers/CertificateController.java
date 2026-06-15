package com.pki.example.controllers;

import com.pki.example.dto.CertificateResponseDto;
import com.pki.example.dto.IssuanceResultDto;
import com.pki.example.dto.IssueCertificateRequest;
import com.pki.example.dto.RevokeCertificateRequest;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import com.pki.example.repository.UserRepository;
import com.pki.example.service.AuditLogService;
import com.pki.example.service.CertificateIssuanceService;
import com.pki.example.service.CertificateService;
import com.pki.example.service.KeyStoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import javax.validation.Valid;
import javax.validation.constraints.Size;
import com.pki.example.dto.CertificateTreeNodeDto;
import org.springframework.validation.annotation.Validated;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/certificates")
@RequiredArgsConstructor
@Validated
public class CertificateController {

    private final UserRepository userRepository;
    private final CertificateRecordRepository certificateRecordRepository;
    private final CertificateService certificateService;
    private final CertificateIssuanceService certificateIssuanceService;
    private final KeyStoreService keyStoreService;
    private final AuditLogService auditLogService;

    @PostMapping("/issue")
    public ResponseEntity<?> issueCertificate(Authentication authentication,
                                               @Valid @RequestBody IssueCertificateRequest request) {
        try {
            IssuanceResultDto result = certificateIssuanceService.issueCertificate(
                    authentication.getName(), request);
            auditLogService.logCertificateIssued(
                    authentication.getName(),
                    result.getCertificate().getSerialNumber(),
                    result.getCertificate().getCommonName(),
                    request.getCertificateType()
            );
            return ResponseEntity.ok(result);
        } catch (SecurityException e) {
            auditLogService.logCertificateIssueFailed(authentication.getName(), e.getMessage());
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            auditLogService.logCertificateIssueFailed(authentication.getName(), e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/ca")
    public ResponseEntity<?> getCaCertificates(Authentication authentication) {
        try {
            User user = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));

            List<CertificateRecord> allCa = certificateRecordRepository.findByRevokedFalse()
                    .stream()
                    .filter(r -> r.getCertificateType() == CertificateType.ROOT
                            || r.getCertificateType() == CertificateType.INTERMEDIATE)
                    .collect(Collectors.toList());

            List<CertificateRecord> visible;
            if (user.getRole() == Role.ADMIN) {
                visible = allCa;
            } else if (user.getRole() == Role.USER) {
                String userOrg = user.getOrganization();
                visible = allCa.stream()
                        .filter(r -> userOrg != null && userOrg.equalsIgnoreCase(r.getOrganization()))
                        .collect(Collectors.toList());
            } else {
                Set<Long> chainIds = getChainIds(user.getId());
                visible = allCa.stream()
                        .filter(r -> chainIds.contains(r.getId()))
                        .collect(Collectors.toList());
            }

            List<Map<String, Object>> result = visible.stream().map(r -> {
                Map<String, Object> m = new HashMap<>();
                m.put("serialNumber", r.getSerialNumber());
                m.put("commonName", r.getCommonName());
                m.put("certificateType", r.getCertificateType().name());
                m.put("validTo", r.getValidTo().toString());
                m.put("organization", r.getOrganization());
                return m;
            }).collect(Collectors.toList());

            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/owner-org")
    public ResponseEntity<?> getOwnerOrganization(@RequestParam String email,
                                                   Authentication authentication) {
        try {
            User requester = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));
            if (requester.getRole() != Role.ADMIN) {
                return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
            }
            return userRepository.findByEmail(email)
                    .map(u -> ResponseEntity.ok((Object) Map.of(
                            "organization", u.getOrganization() != null ? u.getOrganization() : "",
                            "role", u.getRole().name()
                    )))
                    .orElse(ResponseEntity.ok(Map.of()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/root")
    public ResponseEntity<?> createRootCertificate(Authentication authentication) {
        try {
            var existing = certificateRecordRepository.findByCertificateType(CertificateType.ROOT);
            if (!existing.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Root certificate already exists"));
            }

            String today = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);
            String inTenYears = LocalDate.now().plusYears(10).format(DateTimeFormatter.ISO_LOCAL_DATE);

            IssueCertificateRequest req = new IssueCertificateRequest();
            req.setCommonName("Root CA");
            req.setOrganization("PKI Organization");
            req.setCertificateType("ROOT");
            req.setValidFrom(today);
            req.setValidTo(inTenYears);
            req.setIsCA(true);
            req.setKeyUsages(List.of("KEY_CERT_SIGN", "CRL_SIGN", "DIGITAL_SIGNATURE"));

            IssuanceResultDto result = certificateIssuanceService.issueCertificate(
                    authentication.getName(), req);
            CertificateResponseDto cert = result.getCertificate();
            auditLogService.logRootCertificateCreated(authentication.getName(), cert.getSerialNumber());
            return ResponseEntity.ok(Map.of(
                    "serialNumber", cert.getSerialNumber(),
                    "commonName", cert.getCommonName(),
                    "validFrom", cert.getValidFrom().toString(),
                    "validTo", cert.getValidTo().toString(),
                    "revoked", cert.isRevoked()
            ));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/root")
    public ResponseEntity<?> getRootCertificate() {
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
            List<CertificateResponseDto> certs = certificateService.getCertificatesForUser(
                    authentication.getName());
            return ResponseEntity.ok(certs);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{serialNumber}/download")
    public ResponseEntity<?> downloadCertificate(@PathVariable @Size(max = 100) String serialNumber,
                                                  Authentication authentication) {
        try {
            User user = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));

            CertificateRecord record = certificateRecordRepository.findBySerialNumber(serialNumber)
                    .orElseThrow(() -> new IllegalArgumentException("Certificate not found"));

            if (!canDownload(user, record)) {
                auditLogService.logAccessDenied(authentication.getName(), "", "/api/certificates/" + serialNumber + "/download");
                return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
            }

            java.security.cert.X509Certificate x509;
            String pemPath = record.getCertPemPath();
            if (pemPath != null && new java.io.File(pemPath).exists()) {
                x509 = keyStoreService.getCertificateFromPem(record);
            } else {
                x509 = keyStoreService.getCertificate(record);
            }
            java.io.StringWriter sw = new java.io.StringWriter();
            try (org.bouncycastle.util.io.pem.PemWriter pw =
                         new org.bouncycastle.util.io.pem.PemWriter(sw)) {
                pw.writeObject(new org.bouncycastle.util.io.pem.PemObject(
                        "CERTIFICATE", x509.getEncoded()));
            }
            byte[] pemBytes = sw.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);

            auditLogService.logCertificateDownloaded(authentication.getName(), serialNumber);
            String filename = "certificate-" + serialNumber + ".pem";
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                    .contentType(MediaType.valueOf("application/x-pem-file"))
                    .contentLength(pemBytes.length)
                    .body(pemBytes);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{serialNumber}")
    public ResponseEntity<?> getCertificateBySerial(@PathVariable @Size(max = 100) String serialNumber,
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

    private boolean canDownload(User user, CertificateRecord record) {
        if (user.getRole() == Role.ADMIN) return true;
        if (user.getRole() == Role.CA_USER) {
            return getChainIds(user.getId()).contains(record.getId());
        }
        return record.getOwner() != null
                && record.getOwner().getId().equals(user.getId());
    }

    private Set<Long> getChainIds(Long caUserId) {
        Set<Long> visited = new LinkedHashSet<>();
        Queue<Long> queue = new LinkedList<>();
        certificateRecordRepository.findByOwnerId(caUserId).forEach(cert -> {
            if (visited.add(cert.getId())) queue.add(cert.getId());
        });
        while (!queue.isEmpty()) {
            Long issuerId = queue.poll();
            certificateRecordRepository.findByIssuerId(issuerId).forEach(cert -> {
                if (visited.add(cert.getId())) queue.add(cert.getId());
            });
        }
        return visited;
    }

    @PostMapping("/{serialNumber}/revoke")
    public ResponseEntity<?> revokeCertificate(@PathVariable @Size(max = 100) String serialNumber,
                                                @Valid @RequestBody RevokeCertificateRequest request,
                                                Authentication authentication) {
        try {
            certificateService.revokeCertificate(authentication.getName(), serialNumber, request.getReason());
            auditLogService.logCertificateRevoked(authentication.getName(), serialNumber, request.getReason());
            return ResponseEntity.ok(Map.of("message", "Certificate revoked successfully"));
        } catch (SecurityException e) {
            auditLogService.logCertificateRevokeFailed(authentication.getName(), serialNumber, e.getMessage());
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            auditLogService.logCertificateRevokeFailed(authentication.getName(), serialNumber, e.getMessage());
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/tree")
    public ResponseEntity<?> getCertificateTree(Authentication authentication) {
        try {
            List<CertificateTreeNodeDto> tree = certificateService.getCertificateTree(
                    authentication.getName());
            return ResponseEntity.ok(tree);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
