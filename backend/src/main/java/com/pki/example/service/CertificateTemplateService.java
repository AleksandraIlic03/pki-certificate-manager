package com.pki.example.service;

import com.pki.example.dto.CertificateTemplateRequest;
import com.pki.example.dto.CertificateTemplateResponse;
import com.pki.example.model.CertificateTemplate;
import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateTemplateRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CertificateTemplateService {

    private final CertificateTemplateRepository templateRepository;
    private final UserRepository userRepository;

    @Transactional
    public CertificateTemplateResponse create(String email, CertificateTemplateRequest req) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (owner.getRole() != Role.CA_USER && owner.getRole() != Role.ADMIN)
            throw new SecurityException("Only CA users and admins can create templates");
        if (req.getName() == null || req.getName().isBlank())
            throw new IllegalArgumentException("Template name is required");
        if (req.getCaIssuerSerialNumber() == null || req.getCaIssuerSerialNumber().isBlank())
            throw new IllegalArgumentException("CA issuer is required");

        CertificateTemplate template = CertificateTemplate.builder()
                .name(req.getName().strip())
                .caIssuerSerialNumber(req.getCaIssuerSerialNumber())
                .cnRegex(req.getCnRegex())
                .sanRegex(req.getSanRegex())
                .maxTtlDays(req.getMaxTtlDays())
                .keyUsages(listToString(req.getKeyUsages()))
                .extendedKeyUsages(listToString(req.getExtendedKeyUsages()))
                .owner(owner)
                .build();

        return toResponse(templateRepository.save(template));
    }

    @Transactional(readOnly = true)
    public List<CertificateTemplateResponse> getMyTemplates(String email) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return templateRepository.findByOwner(owner)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CertificateTemplateResponse> getByIssuer(String issuerSerial) {
        return templateRepository.findByCaIssuerSerialNumber(issuerSerial)
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public void delete(String email, Long id) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        CertificateTemplate template = templateRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Template not found"));
        if (!template.getOwner().getId().equals(user.getId()) && user.getRole() != Role.ADMIN)
            throw new SecurityException("Access denied");
        templateRepository.delete(template);
    }

    private String listToString(List<String> list) {
        if (list == null || list.isEmpty()) return null;
        return String.join(",", list);
    }

    private List<String> stringToList(String s) {
        if (s == null || s.isBlank()) return Collections.emptyList();
        return Arrays.asList(s.split(","));
    }

    private CertificateTemplateResponse toResponse(CertificateTemplate t) {
        return new CertificateTemplateResponse(
                t.getId(),
                t.getName(),
                t.getCaIssuerSerialNumber(),
                t.getCnRegex(),
                t.getSanRegex(),
                t.getMaxTtlDays(),
                stringToList(t.getKeyUsages()),
                stringToList(t.getExtendedKeyUsages()),
                t.getOwner().getEmail(),
                t.getCreatedAt()
        );
    }
}
