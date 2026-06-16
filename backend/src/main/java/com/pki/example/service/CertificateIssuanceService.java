package com.pki.example.service;

import com.pki.example.certificates.CertificateGenerator;
import com.pki.example.data.Issuer;
import com.pki.example.data.Subject;
import com.pki.example.dto.CertificateResponseDto;
import com.pki.example.dto.IssuanceResultDto;
import com.pki.example.dto.IssueCertificateRequest;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateTemplate;
import com.pki.example.model.CertificateType;
import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import com.pki.example.repository.CertificateTemplateRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.asn1.x500.X500NameBuilder;
import org.bouncycastle.asn1.x500.style.BCStyle;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.security.*;
import java.security.cert.X509Certificate;
import java.text.SimpleDateFormat;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Base64;
import java.util.Date;

@Slf4j
@Service
@RequiredArgsConstructor
public class CertificateIssuanceService {

    private final CertificateRecordRepository certRepo;
    private final UserRepository userRepo;
    private final KeyStoreService keyStoreService;
    private final AesEncryptionService aesEncryptionService;
    private final EmailService emailService;
    private final CertificateTemplateRepository templateRepository;

    @org.springframework.beans.factory.annotation.Value("${app.backend-url}")
    private String backendUrl;

    @Transactional
    public IssuanceResultDto issueCertificate(String requestingEmail,
            IssueCertificateRequest req) throws Exception {

        User requester = userRepo.findByEmail(requestingEmail)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        CertificateType certType = CertificateType.valueOf(req.getCertificateType());

        // Authorization
        if (certType == CertificateType.ROOT && requester.getRole() != Role.ADMIN) {
            throw new SecurityException("Only admin can issue root certificates");
        }
        if (requester.getRole() == Role.USER) {
            throw new SecurityException("Regular users cannot directly issue certificates. Use CSR.");
        }

        // Template validacija CN regex-a
        if (req.getTemplateId() != null) {
            CertificateTemplate template = templateRepository.findById(req.getTemplateId())
                    .orElseThrow(() -> new IllegalArgumentException("Template not found"));
            if (template.getCnRegex() != null && !template.getCnRegex().isBlank()) {
                String cn = req.getCommonName() != null ? req.getCommonName() : "";
                if (!cn.matches(template.getCnRegex())) {
                    throw new IllegalArgumentException(
                            "Common Name '" + cn + "' does not match template pattern: " + template.getCnRegex());
                }
            }
            if (template.getMaxTtlDays() != null) {
                java.text.SimpleDateFormat sdf2 = new java.text.SimpleDateFormat("yyyy-MM-dd");
                java.util.Date from2 = sdf2.parse(req.getValidFrom());
                java.util.Date to2 = sdf2.parse(req.getValidTo());
                long diffDays = (to2.getTime() - from2.getTime()) / (1000 * 60 * 60 * 24);
                if (diffDays > template.getMaxTtlDays()) {
                    throw new IllegalArgumentException(
                            "Certificate duration " + diffDays + " days exceeds template max TTL: " + template.getMaxTtlDays() + " days");
                }
            }
        }

        // Validiraj ulazne podatke
        if (req.getCommonName() == null || req.getCommonName().isBlank()) {
            throw new IllegalArgumentException("Common Name (CN) is required");
        }
        if (req.getValidFrom() == null || req.getValidTo() == null) {
            throw new IllegalArgumentException("Validity period is required");
        }

        SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd");
        Date startDate = sdf.parse(req.getValidFrom());
        Date endDate = sdf.parse(req.getValidTo());

        if (!endDate.after(startDate)) {
            throw new IllegalArgumentException("End date must be after start date");
        }

        String serial = new BigInteger(64, new SecureRandom()).abs().toString();

        KeyPair subjectKP = generateKeyPair();
        X500Name subjectName = buildX500Name(req);
        Subject subject = new Subject(subjectKP.getPublic(), subjectName);

        Issuer issuer;
        CertificateRecord issuerRecord = null;

        if (certType == CertificateType.ROOT) {
            // Self-signed: issuer == subject, same key pair
            issuer = new Issuer(subjectKP.getPrivate(), subjectKP.getPublic(), subjectName);
        } else {
            if (req.getIssuerSerialNumber() == null || req.getIssuerSerialNumber().isBlank()) {
                throw new IllegalArgumentException("Issuer serial number is required for non-root certificates");
            }
            issuerRecord = certRepo.findBySerialNumber(req.getIssuerSerialNumber())
                    .orElseThrow(() -> new IllegalArgumentException("Issuer certificate not found"));

            validateIssuer(issuerRecord, endDate);
            checkIssuerAccess(requester, issuerRecord, req);

            PrivateKey issuerPrivKey = keyStoreService.getPrivateKey(issuerRecord);
            X509Certificate issuerX509 = keyStoreService.getCertificate(issuerRecord);
            X500Name issuerX500 = X500Name.getInstance(issuerX509.getSubjectX500Principal().getEncoded());
            issuer = new Issuer(issuerPrivKey, issuerX509.getPublicKey(), issuerX500);
        }

        String crlUrl = (req.getIssuerSerialNumber() != null && !req.getIssuerSerialNumber().isBlank())
                ? backendUrl + "/api/crl/" + req.getIssuerSerialNumber()
                : null;

        X509Certificate x509 = CertificateGenerator.generateCertificate(
                subject, issuer, startDate, endDate, serial, req, crlUrl);
        if (x509 == null) {
            throw new RuntimeException("Certificate generation failed");
        }

        if (certType == CertificateType.END_ENTITY) {
            if (req.getOwnerEmail() == null || req.getOwnerEmail().isBlank()) {
                throw new IllegalArgumentException("Owner email is required when issuing an End Entity certificate");
            }
        }

        User owner = requester;
        if (req.getOwnerEmail() != null && !req.getOwnerEmail().isBlank()) {
            owner = userRepo.findByEmail(req.getOwnerEmail())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "User with email " + req.getOwnerEmail() + " not found"));
        }

        if (owner.getRole() == Role.CA_USER
                && owner.getOrganization() != null && !owner.getOrganization().isBlank()) {
            if (req.getOrganization() == null || req.getOrganization().isBlank()
                    || !req.getOrganization().equalsIgnoreCase(owner.getOrganization())) {
                throw new IllegalArgumentException(
                        "Certificate organization must match CA user's organization: "
                                + owner.getOrganization());
            }
        }

        CertificateRecord record;

        if (certType == CertificateType.END_ENTITY) {
            record = keyStoreService.storeEECertificate(
                    x509, serial, owner, issuerRecord, startDate, endDate);
            String pkcs12Password = aesEncryptionService.generateRandomPassword();
            byte[] pkcs12Bytes = buildPkcs12(subjectKP.getPrivate(), x509, pkcs12Password);
            emailService.sendCertificateEmail(owner.getEmail(), record.getCommonName(), pkcs12Bytes, pkcs12Password);
        } else {
            record = keyStoreService.storeCACertificate(
                    x509, subjectKP.getPrivate(), serial, owner, certType, issuerRecord, startDate, endDate);
        }

        return new IssuanceResultDto(CertificateResponseDto.from(record));
    }

    private void validateIssuer(CertificateRecord issuerRecord, Date requestedEndDate) throws Exception {
        CertificateRecord current = issuerRecord;
        while (current != null) {
            if (current.isRevoked()) {
                throw new IllegalArgumentException(
                        "Certificate in chain is revoked: CN=" + current.getCommonName()
                        + ", serial=" + current.getSerialNumber());
            }
            current = current.getIssuer();
        }
        LocalDateTime now = LocalDateTime.now();
        if (issuerRecord.getValidTo().isBefore(now)) {
            throw new IllegalArgumentException("Issuer certificate has expired");
        }
        LocalDateTime reqEnd = requestedEndDate.toInstant()
                .atZone(ZoneId.systemDefault()).toLocalDateTime();
        if (reqEnd.isAfter(issuerRecord.getValidTo())) {
            throw new IllegalArgumentException(
                    "Requested validity exceeds issuer validity. Issuer expires: "
                            + issuerRecord.getValidTo().toLocalDate());
        }
        verifySignature(issuerRecord);
    }

    private void verifySignature(CertificateRecord record) throws Exception {
        X509Certificate cert = keyStoreService.getCertificate(record);
        CertificateRecord parentRecord = record.getIssuer();

        java.security.PublicKey signerPublicKey;
        if (parentRecord == null) {
            // ROOT sertifikat: potpisan sopstvenim ključem
            signerPublicKey = cert.getPublicKey();
        } else {
            X509Certificate parentCert = keyStoreService.getCertificate(parentRecord);
            signerPublicKey = parentCert.getPublicKey();
        }

        try {
            cert.verify(signerPublicKey);
        } catch (java.security.SignatureException e) {
            throw new IllegalArgumentException(
                    "Issuer certificate has an invalid signature — it may have been tampered with");
        } catch (java.security.InvalidKeyException e) {
            throw new IllegalArgumentException(
                    "Issuer certificate has an incompatible key for signature verification");
        }
    }

    private void checkIssuerAccess(User user, CertificateRecord issuerRecord,
                                   IssueCertificateRequest req) {
        if (user.getRole() == Role.ADMIN) return;
        if (user.getRole() == Role.CA_USER) {
            // Provjeri da Organization u novom sertifikatu odgovara organizaciji CA usera
            if (req.getOrganization() != null && !req.getOrganization().isBlank()
                    && !req.getOrganization().equalsIgnoreCase(user.getOrganization())) {
                throw new SecurityException(
                        "CA user can only issue certificates for their own organization: "
                                + user.getOrganization());
            }

            // Provjeri da issuer pripada CA userovom lancu
            CertificateRecord current = issuerRecord;
            while (current != null) {
                if (current.getOwner() != null
                        && current.getOwner().getId().equals(user.getId())) {
                    return;
                }
                current = current.getIssuer();
            }
            throw new SecurityException("CA user does not have access to the selected issuer certificate");
        }
        throw new SecurityException("Insufficient permissions to issue certificates");
    }

    private X500Name buildX500Name(IssueCertificateRequest req) {
        X500NameBuilder builder = new X500NameBuilder(BCStyle.INSTANCE);
        addRdn(builder, BCStyle.CN, req.getCommonName());
        addRdn(builder, BCStyle.SURNAME, req.getSurname());
        addRdn(builder, BCStyle.GIVENNAME, req.getGivenName());
        addRdn(builder, BCStyle.O, req.getOrganization());
        addRdn(builder, BCStyle.OU, req.getOrganizationalUnit());
        addRdn(builder, BCStyle.C, req.getCountry());
        addRdn(builder, BCStyle.ST, req.getState());
        addRdn(builder, BCStyle.L, req.getLocality());
        addRdn(builder, BCStyle.E, req.getEmail());
        addRdn(builder, BCStyle.UID, req.getUid());
        return builder.build();
    }

    private void addRdn(X500NameBuilder builder,
            org.bouncycastle.asn1.ASN1ObjectIdentifier oid, String value) {
        if (value != null && !value.isBlank()) {
            builder.addRDN(oid, value);
        }
    }

    private KeyPair generateKeyPair() throws Exception {
        KeyPairGenerator keyGen = KeyPairGenerator.getInstance("RSA");
        SecureRandom random = SecureRandom.getInstance("SHA1PRNG", "SUN");
        keyGen.initialize(2048, random);
        return keyGen.generateKeyPair();
    }

    private byte[] buildPkcs12(PrivateKey privateKey, X509Certificate cert, String password) throws Exception {
        KeyStore p12 = KeyStore.getInstance("PKCS12");
        p12.load(null, password.toCharArray());
        p12.setKeyEntry("end-entity", privateKey, password.toCharArray(),
                new java.security.cert.Certificate[]{cert});
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        p12.store(baos, password.toCharArray());
        return baos.toByteArray();
    }
}
