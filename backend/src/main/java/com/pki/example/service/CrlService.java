package com.pki.example.service;

import com.pki.example.model.CertificateRecord;
import com.pki.example.repository.CertificateRecordRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bouncycastle.asn1.x509.CRLNumber;
import org.bouncycastle.asn1.x509.Extension;
import org.bouncycastle.cert.X509CRLHolder;
import org.bouncycastle.cert.X509v2CRLBuilder;
import org.bouncycastle.cert.jcajce.JcaX509v2CRLBuilder;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.operator.ContentSigner;
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder;
import org.springframework.stereotype.Service;

import java.math.BigInteger;
import java.security.PrivateKey;
import java.security.Security;
import java.security.cert.X509Certificate;
import java.time.ZoneId;
import java.util.Date;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class CrlService {

    private final CertificateRecordRepository certRepo;
    private final KeyStoreService keyStoreService;

    static {
        Security.addProvider(new BouncyCastleProvider());
    }

    public byte[] generateCrl(String issuerSerialNumber) throws Exception {
        CertificateRecord issuerRecord = certRepo.findBySerialNumber(issuerSerialNumber)
                .orElseThrow(() -> new IllegalArgumentException("Issuer not found: " + issuerSerialNumber));

        if (issuerRecord.getKeystorePath() == null || issuerRecord.getKeystorePath().isBlank()) {
            throw new IllegalArgumentException("Serial " + issuerSerialNumber + " is not a CA certificate — use the issuer's serial number");
        }
        if (issuerRecord.isRevoked()) {
            throw new IllegalArgumentException("Cannot generate CRL: issuer certificate is revoked");
        }

        PrivateKey issuerPrivKey = keyStoreService.getPrivateKey(issuerRecord);
        X509Certificate issuerCert = keyStoreService.getCertificate(issuerRecord);

        Date now = new Date();
        Date nextUpdate = new Date(now.getTime() + 24L * 60 * 60 * 1000);

        X509v2CRLBuilder crlBuilder = new JcaX509v2CRLBuilder(
                issuerCert.getSubjectX500Principal(), now);
        crlBuilder.setNextUpdate(nextUpdate);
        crlBuilder.addExtension(Extension.cRLNumber, false, new CRLNumber(BigInteger.valueOf(System.currentTimeMillis() / 1000)));

        List<CertificateRecord> revoked = certRepo.findRevokedByIssuerId(issuerRecord.getId());
        log.info("CRL for issuer serial={} id={}: {} revoked cert(s)", issuerSerialNumber, issuerRecord.getId(), revoked.size());
        for (CertificateRecord r : revoked) {
            Date revocationDate = r.getRevokedAt() != null
                    ? Date.from(r.getRevokedAt().atZone(ZoneId.systemDefault()).toInstant())
                    : now;
            crlBuilder.addCRLEntry(new BigInteger(r.getSerialNumber()), revocationDate,
                    toReasonCode(r.getRevocationReason()));
        }

        ContentSigner signer = new JcaContentSignerBuilder("SHA256WithRSAEncryption")
                .setProvider("BC")
                .build(issuerPrivKey);

        X509CRLHolder crlHolder = crlBuilder.build(signer);
        return crlHolder.getEncoded();
    }

    private int toReasonCode(String reason) {
        if (reason == null) return org.bouncycastle.asn1.x509.CRLReason.unspecified;
        switch (reason.toUpperCase()) {
            case "KEY_COMPROMISE":          return org.bouncycastle.asn1.x509.CRLReason.keyCompromise;
            case "CA_COMPROMISE":           return org.bouncycastle.asn1.x509.CRLReason.cACompromise;
            case "AFFILIATION_CHANGED":     return org.bouncycastle.asn1.x509.CRLReason.affiliationChanged;
            case "SUPERSEDED":              return org.bouncycastle.asn1.x509.CRLReason.superseded;
            case "CESSATION_OF_OPERATION":  return org.bouncycastle.asn1.x509.CRLReason.cessationOfOperation;
            case "CERTIFICATE_HOLD":        return org.bouncycastle.asn1.x509.CRLReason.certificateHold;
            case "PRIVILEGE_WITHDRAWN":     return org.bouncycastle.asn1.x509.CRLReason.privilegeWithdrawn;
            case "AA_COMPROMISE":           return org.bouncycastle.asn1.x509.CRLReason.aACompromise;
            default:                        return org.bouncycastle.asn1.x509.CRLReason.unspecified;
        }
    }
}
