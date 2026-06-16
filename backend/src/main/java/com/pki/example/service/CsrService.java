package com.pki.example.service;

import com.pki.example.certificates.CertificateGenerator;
import com.pki.example.data.Issuer;
import com.pki.example.data.Subject;
import com.pki.example.dto.CsrResponseDto;
import com.pki.example.dto.CsrUploadRequest;
import com.pki.example.model.*;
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
import java.math.BigInteger;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Date;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CsrService {

    private final CsrRequestRepository csrRequestRepository;
    private final UserRepository userRepository;
    private final CertificateRecordRepository certificateRecordRepository;
    private final KeyStoreService keyStoreService;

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
                    "Requested duration exceeds CA validity. CA expires on: " + ca.getValidTo().toLocalDate());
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
                .stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CsrResponseDto> getPendingCsrs(String email) {
        User requester = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (requester.getRole() == Role.USER) {
            throw new SecurityException("Access denied");
        }

        List<CsrRequest> pending = csrRequestRepository.findAll().stream()
                .filter(r -> r.getStatus() == CsrStatus.PENDING)
                .collect(Collectors.toList());

        if (requester.getRole() == Role.CA_USER) {
            // CA user only sees CSRs that reference their CA certificates
            pending = pending.stream()
                    .filter(r -> isInCaChain(r.getSelectedCaSerialNumber(), requester.getId()))
                    .collect(Collectors.toList());
        }

        return pending.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public CsrResponseDto approveCsr(String email, Long csrId) throws Exception {
        User approver = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (approver.getRole() == Role.USER) {
            throw new SecurityException("Access denied");
        }

        CsrRequest csrRequest = csrRequestRepository.findById(csrId)
                .orElseThrow(() -> new IllegalArgumentException("CSR request not found"));

        if (csrRequest.getStatus() != CsrStatus.PENDING) {
            throw new IllegalArgumentException("CSR is already " + csrRequest.getStatus().name().toLowerCase());
        }

        CertificateRecord ca = certificateRecordRepository
                .findBySerialNumber(csrRequest.getSelectedCaSerialNumber())
                .orElseThrow(() -> new IllegalArgumentException("CA certificate not found"));

        checkChainNotRevoked(ca);
        if (ca.getValidTo().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("Selected CA has expired");
        }

        if (approver.getRole() == Role.CA_USER
                && !isInCaChain(ca.getSerialNumber(), approver.getId())) {
            throw new SecurityException("CA user does not have access to this CA certificate");
        }

        // Parse CSR and extract public key + subject
        PKCS10CertificationRequest csr = parseCsr(csrRequest.getCsrPem());
        X500Name subjectName = csr.getSubject();
        org.bouncycastle.asn1.x509.SubjectPublicKeyInfo spki = csr.getSubjectPublicKeyInfo();
        java.security.PublicKey publicKey = org.bouncycastle.jce.provider.BouncyCastleProvider
                .getPublicKey(spki);

        // Build issuer from CA keystore
        PrivateKey caPrivKey = keyStoreService.getPrivateKey(ca);
        X509Certificate caCert = keyStoreService.getCertificate(ca);
        X500Name caX500 = X500Name.getInstance(caCert.getSubjectX500Principal().getEncoded());
        Issuer issuer = new Issuer(caPrivKey, caCert.getPublicKey(), caX500);

        Subject subject = new Subject(publicKey, subjectName);

        Date startDate = new Date();
        Date endDate = Date.from(startDate.toInstant()
                .atZone(ZoneId.systemDefault())
                .plusDays(csrRequest.getRequestedDurationDays())
                .toInstant());

        String serial = new BigInteger(64, new SecureRandom()).abs().toString();

        // Generate with basic EE extensions (no CA, digital signature)
        com.pki.example.dto.IssueCertificateRequest extReq = new com.pki.example.dto.IssueCertificateRequest();
        extReq.setIsCA(false);
        extReq.setKeyUsages(List.of("DIGITAL_SIGNATURE", "KEY_ENCIPHERMENT"));

        X509Certificate eeCert = CertificateGenerator.generateCertificate(
                subject, issuer, startDate, endDate, serial, extReq);
        if (eeCert == null) {
            throw new RuntimeException("Certificate generation failed");
        }

        CertificateRecord record = keyStoreService.storeEECertificate(
                eeCert, serial, csrRequest.getOwner(), ca, startDate, endDate);

        csrRequest.setStatus(CsrStatus.APPROVED);
        csrRequest.setIssuedCertificateSerialNumber(serial);
        csrRequestRepository.save(csrRequest);

        return toDto(csrRequest);
    }

    @Transactional
    public CsrResponseDto rejectCsr(String email, Long csrId) {
        User approver = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (approver.getRole() == Role.USER) {
            throw new SecurityException("Access denied");
        }

        CsrRequest csrRequest = csrRequestRepository.findById(csrId)
                .orElseThrow(() -> new IllegalArgumentException("CSR request not found"));

        if (csrRequest.getStatus() != CsrStatus.PENDING) {
            throw new IllegalArgumentException("CSR is already " + csrRequest.getStatus().name().toLowerCase());
        }

        if (approver.getRole() == Role.CA_USER
                && !isInCaChain(csrRequest.getSelectedCaSerialNumber(), approver.getId())) {
            throw new SecurityException("Access denied");
        }

        csrRequest.setStatus(CsrStatus.REJECTED);
        csrRequestRepository.save(csrRequest);
        return toDto(csrRequest);
    }

    private void checkChainNotRevoked(CertificateRecord cert) {
        CertificateRecord current = cert;
        while (current != null) {
            if (current.isRevoked()) {
                throw new IllegalArgumentException(
                        "Certificate in chain is revoked: CN=" + current.getCommonName()
                        + ", serial=" + current.getSerialNumber());
            }
            current = current.getIssuer();
        }
    }

    private boolean isInCaChain(String caSerialNumber, Long caUserId) {
        CertificateRecord cert = certificateRecordRepository.findBySerialNumber(caSerialNumber)
                .orElse(null);
        while (cert != null) {
            if (cert.getOwner() != null && cert.getOwner().getId().equals(caUserId)) {
                return true;
            }
            cert = cert.getIssuer();
        }
        return false;
    }

    private PKCS10CertificationRequest parseCsr(String pem) throws Exception {
        try (PEMParser parser = new PEMParser(new StringReader(pem))) {
            Object obj = parser.readObject();
            if (obj instanceof PKCS10CertificationRequest) {
                return (PKCS10CertificationRequest) obj;
            }
            throw new IllegalArgumentException("Invalid CSR format. Expected PKCS#10 PEM.");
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
