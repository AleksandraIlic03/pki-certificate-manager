package com.pki.example.service;

import com.pki.example.model.CertificateRecord;
import com.pki.example.repository.CertificateRecordRepository;
import lombok.RequiredArgsConstructor;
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
import java.util.Date;
import java.util.List;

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

        PrivateKey issuerPrivKey = keyStoreService.getPrivateKey(issuerRecord);
        X509Certificate issuerCert = keyStoreService.getCertificate(issuerRecord);

        Date now = new Date();
        Date nextUpdate = new Date(now.getTime() + 24L * 60 * 60 * 1000);

        X509v2CRLBuilder crlBuilder = new JcaX509v2CRLBuilder(
                issuerCert.getSubjectX500Principal(), now);
        crlBuilder.setNextUpdate(nextUpdate);

        List<CertificateRecord> revoked = certRepo.findByIssuerAndRevokedTrue(issuerRecord);
        for (CertificateRecord r : revoked) {
            crlBuilder.addCRLEntry(new BigInteger(r.getSerialNumber()), now,
                    org.bouncycastle.asn1.x509.CRLReason.unspecified);
        }

        ContentSigner signer = new JcaContentSignerBuilder("SHA256WithRSAEncryption")
                .setProvider("BC")
                .build(issuerPrivKey);

        X509CRLHolder crlHolder = crlBuilder.build(signer);
        return crlHolder.getEncoded();
    }
}
