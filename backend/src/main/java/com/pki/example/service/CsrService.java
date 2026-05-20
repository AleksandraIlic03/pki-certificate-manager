package com.pki.example.service;

import com.pki.example.dto.CsrResponseDto;
import com.pki.example.dto.CsrUploadRequest;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CsrRequest;
import com.pki.example.model.CsrStatus;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import com.pki.example.repository.CsrRequestRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.bouncycastle.asn1.ASN1ObjectIdentifier;
import org.bouncycastle.asn1.x500.RDN;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.asn1.x500.style.BCStyle;
import org.bouncycastle.asn1.x500.style.IETFUtils;
import org.bouncycastle.openssl.PEMParser;
import org.bouncycastle.pkcs.PKCS10CertificationRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.StringReader;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CsrService {

    private final CsrRequestRepository csrRequestRepository;
    private final UserRepository userRepository;
    private final CertificateRecordRepository certificateRecordRepository;

    @Transactional
    public CsrResponseDto uploadCsr(String email, CsrUploadRequest request) throws Exception {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (request.getCsrPem() == null || request.getCsrPem().isBlank()) {
            throw new IllegalArgumentException("CSR content is required");
        }
        if (request.getCaSerialNumber() == null || request.getCaSerialNumber().isBlank()) {
            throw new IllegalArgumentException("CA selection is required");
        }
        if (request.getDurationDays() <= 0) {
            throw new IllegalArgumentException("Duration must be a positive number of days");
        }

        PKCS10CertificationRequest csr = parseCsr(request.getCsrPem());
        X500Name subject = csr.getSubject();

        CertificateRecord ca = certificateRecordRepository.findBySerialNumber(request.getCaSerialNumber())
                .orElseThrow(() -> new IllegalArgumentException("CA certificate not found"));

        if (ca.isRevoked()) {
            throw new IllegalArgumentException("Selected CA certificate is revoked");
        }

        LocalDateTime requestedEnd = LocalDateTime.now().plusDays(request.getDurationDays());
        if (requestedEnd.isAfter(ca.getValidTo())) {
            throw new IllegalArgumentException(
                    "Requested duration exceeds CA validity. CA expires on: " + ca.getValidTo().toLocalDate()
            );
        }

        CsrRequest csrRequest = CsrRequest.builder()
                .csrPem(request.getCsrPem().strip())
                .commonName(getField(subject, BCStyle.CN))
                .organization(getField(subject, BCStyle.O))
                .country(getField(subject, BCStyle.C))
                .state(getField(subject, BCStyle.ST))
                .locality(getField(subject, BCStyle.L))
                .organizationalUnit(getField(subject, BCStyle.OU))
                .email(getField(subject, BCStyle.E))
                .status(CsrStatus.PENDING)
                .selectedCaSerialNumber(request.getCaSerialNumber())
                .requestedDurationDays(request.getDurationDays())
                .owner(owner)
                .build();

        return toDto(csrRequestRepository.save(csrRequest));
    }

    @Transactional(readOnly = true)
    public List<CsrResponseDto> getForUser(String email) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return csrRequestRepository.findByOwner(owner)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    private PKCS10CertificationRequest parseCsr(String pem) throws Exception {
        try (PEMParser parser = new PEMParser(new StringReader(pem))) {
            Object obj = parser.readObject();
            if (obj instanceof PKCS10CertificationRequest) {
                return (PKCS10CertificationRequest) obj;
            }
            throw new IllegalArgumentException("Invalid CSR format. Expected PKCS#10 PEM (openssl req -new ...)");
        }
    }

    private String getField(X500Name name, ASN1ObjectIdentifier oid) {
        RDN[] rdns = name.getRDNs(oid);
        if (rdns == null || rdns.length == 0) return null;
        return IETFUtils.valueToString(rdns[0].getFirst().getValue());
    }

    private CsrResponseDto toDto(CsrRequest r) {
        return new CsrResponseDto(
                r.getId(),
                r.getCommonName(),
                r.getOrganization(),
                r.getCountry(),
                r.getState(),
                r.getLocality(),
                r.getOrganizationalUnit(),
                r.getEmail(),
                r.getStatus().name(),
                r.getSelectedCaSerialNumber(),
                r.getRequestedDurationDays(),
                r.getCreatedAt()
        );
    }
}
