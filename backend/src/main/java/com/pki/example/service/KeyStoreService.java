package com.pki.example.service;

import com.pki.example.data.Certificate;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.File;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.time.LocalDateTime;
import java.time.ZoneId;

@Service
@RequiredArgsConstructor
public class KeyStoreService {

    private final AesEncryptionService aesEncryptionService;
    private final CertificateRecordRepository certificateRecordRepository;

    @Value("${app.keystore.directory:keystores}")
    private String keystoreDirectory;

    public CertificateRecord storeCACertificate(Certificate certificate, User owner, CertificateType type, CertificateRecord issuerRecord) throws Exception {

        String alias = "cert-" + certificate.getSerialNumber();
        String keystorePassword = aesEncryptionService.generateRandomPassword();

        String keystorePath = keystoreDirectory + File.separator + alias + ".p12";

        File dir = new File(keystoreDirectory);
        if (!dir.exists()) {
            dir.mkdirs();
        }

        KeyStore keyStore = KeyStore.getInstance("PKCS12");
        keyStore.load(null, keystorePassword.toCharArray());

        X509Certificate x509Cert = certificate.getX509Certificate();
        PrivateKey privateKey = certificate.getIssuer().getPrivateKey();

        X509Certificate[] chain = new X509Certificate[]{x509Cert};

        keyStore.setKeyEntry(alias, privateKey, keystorePassword.toCharArray(), chain);

        try (FileOutputStream fos = new FileOutputStream(keystorePath)) {
            keyStore.store(fos, keystorePassword.toCharArray());
        }

        String encryptedPassword = aesEncryptionService.encrypt(keystorePassword);

        CertificateRecord record = CertificateRecord.builder()
                .serialNumber(certificate.getSerialNumber())
                .commonName(certificate.getSubject().getX500Name().toString())
                .organization(extractOrganization(certificate))
                .certificateType(type)
                .validFrom(toLocalDateTime(certificate.getStartDate()))
                .validTo(toLocalDateTime(certificate.getEndDate()))
                .keystorePath(keystorePath)
                .encryptedKeystorePassword(encryptedPassword)
                .alias(alias)
                .revoked(false)
                .issuer(issuerRecord)
                .owner(owner)
                .build();

        return certificateRecordRepository.save(record);
    }

    public KeyStore loadKeyStore(CertificateRecord record) throws Exception {
        String password = aesEncryptionService.decrypt(record.getEncryptedKeystorePassword());
        KeyStore keyStore = KeyStore.getInstance("PKCS12");
        try (FileInputStream fis = new FileInputStream(record.getKeystorePath())) {
            keyStore.load(fis, password.toCharArray());
        }
        return keyStore;
    }

    public PrivateKey getPrivateKey(CertificateRecord record) throws Exception {
        String password = aesEncryptionService.decrypt(record.getEncryptedKeystorePassword());
        KeyStore keyStore = loadKeyStore(record);
        return (PrivateKey) keyStore.getKey(record.getAlias(), password.toCharArray());
    }

    public X509Certificate getCertificate(CertificateRecord record) throws Exception {
        KeyStore keyStore = loadKeyStore(record);
        return (X509Certificate) keyStore.getCertificate(record.getAlias());
    }

    private LocalDateTime toLocalDateTime(java.util.Date date) {
        return date.toInstant().atZone(ZoneId.systemDefault()).toLocalDateTime();
    }

    private String extractOrganization(Certificate certificate) {
        String dn = certificate.getSubject().getX500Name().toString();
        for (String part : dn.split(",")) {
            if (part.trim().startsWith("O=")) {
                return part.trim().substring(2);
            }
        }
        return "Unknown";
    }
}