package com.pki.example.service;

import com.pki.example.dto.CertificateExtensionsDto;
import com.pki.example.dto.CertificateResponseDto;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.pki.example.dto.CertificateTreeNodeDto;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CertificateService {

    private final CertificateRecordRepository certificateRecordRepository;
    private final UserRepository userRepository;
    private final KeyStoreService keyStoreService;

    @Transactional(readOnly = true)
    public List<CertificateResponseDto> getCertificatesForUser(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        List<CertificateRecord> records;

        if (user.getRole() == Role.ADMIN) {
            records = certificateRecordRepository.findAll();
        } else if (user.getRole() == Role.CA_USER) {
            records = getChainForCaUser(user.getId());
        } else {
            records = certificateRecordRepository.findByOwnerId(user.getId())
                    .stream()
                    .filter(r -> r.getCertificateType() == CertificateType.END_ENTITY)
                    .collect(Collectors.toList());
        }

        return records.stream()
                .map(CertificateResponseDto::from)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CertificateResponseDto getCertificateBySerial(String email, String serialNumber) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        CertificateRecord record = certificateRecordRepository.findBySerialNumber(serialNumber)
                .orElseThrow(() -> new IllegalArgumentException("Certificate not found"));

        if (!canAccess(user, record)) {
            throw new SecurityException("Access denied");
        }

        CertificateExtensionsDto extensions = null;
        try {
            java.security.cert.X509Certificate x509 = keyStoreService.getCertificateFromPem(record);
            extensions = keyStoreService.parseExtensions(x509);
        } catch (Exception ignored) {}

        return CertificateResponseDto.from(record, extensions);
    }

    private boolean canAccess(User user, CertificateRecord record) {
        if (user.getRole() == Role.ADMIN) {
            return true;
        }
        if (user.getRole() == Role.CA_USER) {
            Set<Long> chainIds = getChainIds(user.getId());
            return chainIds.contains(record.getId());
        }
        return record.getOwner() != null
                && record.getOwner().getId().equals(user.getId())
                && record.getCertificateType() == CertificateType.END_ENTITY;
    }

    private List<CertificateRecord> getChainForCaUser(Long caUserId) {
        Set<Long> visited = new LinkedHashSet<>();
        List<CertificateRecord> result = new ArrayList<>();

        List<CertificateRecord> owned = certificateRecordRepository.findByOwnerId(caUserId);
        Queue<Long> queue = new LinkedList<>();

        for (CertificateRecord cert : owned) {
            if (visited.add(cert.getId())) {
                result.add(cert);
                queue.add(cert.getId());
            }
        }

        while (!queue.isEmpty()) {
            Long issuerId = queue.poll();
            for (CertificateRecord issued : certificateRecordRepository.findByIssuerId(issuerId)) {
                if (visited.add(issued.getId())) {
                    result.add(issued);
                    queue.add(issued.getId());
                }
            }
        }

        return result;
    }

    private Set<Long> getChainIds(Long caUserId) {
        return getChainForCaUser(caUserId).stream()
                .map(CertificateRecord::getId)
                .collect(Collectors.toSet());
    }

    @Transactional(readOnly = true)
    public List<CertificateTreeNodeDto> getCertificateTree(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        List<CertificateRecord> roots;

        if (user.getRole() == Role.ADMIN) {
            roots = certificateRecordRepository.findByCertificateType(CertificateType.ROOT);
        } else if (user.getRole() == Role.CA_USER) {
            roots = certificateRecordRepository.findByOwnerId(user.getId())
                    .stream()
                    .filter(r -> r.getIssuer() == null ||
                            !getChainIds(user.getId()).contains(r.getIssuer().getId()))
                    .collect(Collectors.toList());
        } else {
            throw new SecurityException("Access denied");
        }

        return roots.stream()
                .map(this::buildNode)
                .collect(Collectors.toList());
    }

    private CertificateTreeNodeDto buildNode(CertificateRecord record) {
        List<CertificateTreeNodeDto> children = certificateRecordRepository
                .findByIssuerId(record.getId())
                .stream()
                .map(this::buildNode)
                .collect(Collectors.toList());

        return new CertificateTreeNodeDto(
                record.getSerialNumber(),
                record.getCommonName(),
                record.getCertificateType().name(),
                record.getValidTo().toLocalDate().toString(),
                record.isRevoked(),
                children
        );
    }
}