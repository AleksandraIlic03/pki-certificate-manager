package com.pki.example.service;

import com.pki.example.dto.CertificateExtensionsDto;
import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import com.pki.example.model.User;
import com.pki.example.repository.CertificateRecordRepository;
import lombok.RequiredArgsConstructor;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.asn1.x500.style.BCStyle;
import org.bouncycastle.asn1.x500.style.IETFUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import org.bouncycastle.util.io.pem.PemObject;
import org.bouncycastle.util.io.pem.PemWriter;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileWriter;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Service
@RequiredArgsConstructor
public class KeyStoreService {

    private final AesEncryptionService aesEncryptionService;
    private final CertificateRecordRepository certificateRecordRepository;

    @Value("${app.keystore.directory:keystores}")
    private String keystoreDirectory;

    public CertificateRecord storeCACertificate(
            X509Certificate cert,
            PrivateKey certPrivateKey,
            String serialNumber,
            User owner,
            CertificateType type,
            CertificateRecord issuerRecord,
            Date startDate,
            Date endDate) throws Exception {

        String alias = "cert-" + serialNumber;
        String keystorePassword = aesEncryptionService.generateRandomPassword();
        String keystorePath = keystoreDirectory + File.separator + alias + ".p12";

        ensureDirectory();

        KeyStore keyStore = KeyStore.getInstance("PKCS12");
        keyStore.load(null, keystorePassword.toCharArray());

        X509Certificate[] chain = buildChain(cert, issuerRecord);
        keyStore.setKeyEntry(alias, certPrivateKey, keystorePassword.toCharArray(), chain);

        try (FileOutputStream fos = new FileOutputStream(keystorePath)) {
            keyStore.store(fos, keystorePassword.toCharArray());
        }

        String encryptedPassword = aesEncryptionService.encrypt(keystorePassword);
        X500Name subjectName = X500Name.getInstance(cert.getSubjectX500Principal().getEncoded());

        CertificateRecord record = CertificateRecord.builder()
                .serialNumber(serialNumber)
                .commonName(getField(subjectName, "CN"))
                .organization(getField(subjectName, "O"))
                .certificateType(type)
                .validFrom(toLocalDateTime(startDate))
                .validTo(toLocalDateTime(endDate))
                .keystorePath(keystorePath)
                .encryptedKeystorePassword(encryptedPassword)
                .alias(alias)
                .certPemPath(keystoreDirectory + File.separator + alias + ".pem")
                .revoked(false)
                .issuer(issuerRecord)
                .owner(owner)
                .build();

        writeCertToPem(cert, record.getCertPemPath());
        return certificateRecordRepository.save(record);
    }

    public CertificateRecord storeEECertificate(
            X509Certificate cert,
            String serialNumber,
            User owner,
            CertificateRecord issuerRecord,
            Date startDate,
            Date endDate) throws Exception {

        String alias = "ee-" + serialNumber;
        String pemPath = keystoreDirectory + File.separator + alias + ".pem";

        ensureDirectory();
        writeCertToPem(cert, pemPath);

        X500Name subjectName = X500Name.getInstance(cert.getSubjectX500Principal().getEncoded());

        CertificateRecord record = CertificateRecord.builder()
                .serialNumber(serialNumber)
                .commonName(getField(subjectName, "CN"))
                .organization(getField(subjectName, "O"))
                .certificateType(CertificateType.END_ENTITY)
                .validFrom(toLocalDateTime(startDate))
                .validTo(toLocalDateTime(endDate))
                .certPemPath(pemPath)
                .keystorePath("")
                .encryptedKeystorePassword("")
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
        if (record.getKeystorePath() == null) {
            return getCertificateFromPem(record);
        }
        KeyStore keyStore = loadKeyStore(record);
        return (X509Certificate) keyStore.getCertificate(record.getAlias());
    }

    private X509Certificate[] buildChain(X509Certificate thisCert,
            CertificateRecord issuerRecord) throws Exception {
        List<X509Certificate> chain = new ArrayList<>();
        chain.add(thisCert);
        CertificateRecord current = issuerRecord;
        while (current != null) {
            chain.add(getCertificate(current));
            current = current.getIssuer();
        }
        return chain.toArray(new X509Certificate[0]);
    }

    public X509Certificate getCertificateFromPem(CertificateRecord record) throws Exception {
        try (java.io.FileReader fr = new java.io.FileReader(record.getCertPemPath());
             org.bouncycastle.openssl.PEMParser parser = new org.bouncycastle.openssl.PEMParser(fr)) {
            org.bouncycastle.cert.X509CertificateHolder holder =
                    (org.bouncycastle.cert.X509CertificateHolder) parser.readObject();
            return new org.bouncycastle.cert.jcajce.JcaX509CertificateConverter().getCertificate(holder);
        }
    }

    public CertificateExtensionsDto parseExtensions(X509Certificate cert) {
        boolean isCA = cert.getBasicConstraints() != -1;
        int bc = cert.getBasicConstraints();
        Integer pathLength = (bc >= 0 && bc != Integer.MAX_VALUE) ? bc : null;

        List<String> keyUsages = new ArrayList<>();
        boolean[] ku = cert.getKeyUsage();
        if (ku != null) {
            String[] names = {"DIGITAL_SIGNATURE", "NON_REPUDIATION", "KEY_ENCIPHERMENT",
                    "DATA_ENCIPHERMENT", "KEY_AGREEMENT", "KEY_CERT_SIGN", "CRL_SIGN",
                    "ENCIPHER_ONLY", "DECIPHER_ONLY"};
            for (int i = 0; i < names.length && i < ku.length; i++) {
                if (ku[i]) keyUsages.add(names[i]);
            }
        }

        List<String> ekus = new ArrayList<>();
        try {
            java.util.List<String> oids = cert.getExtendedKeyUsage();
            if (oids != null) {
                java.util.Map<String, String> oidMap = new java.util.HashMap<>();
                oidMap.put("1.3.6.1.5.5.7.3.1", "SERVER_AUTH");
                oidMap.put("1.3.6.1.5.5.7.3.2", "CLIENT_AUTH");
                oidMap.put("1.3.6.1.5.5.7.3.3", "CODE_SIGNING");
                oidMap.put("1.3.6.1.5.5.7.3.4", "EMAIL_PROTECTION");
                oidMap.put("1.3.6.1.5.5.7.3.8", "TIME_STAMPING");
                for (String oid : oids) ekus.add(oidMap.getOrDefault(oid, oid));
            }
        } catch (Exception ignored) {}

        List<String> sans = new ArrayList<>();
        try {
            java.util.Collection<java.util.List<?>> altNames = cert.getSubjectAlternativeNames();
            if (altNames != null) {
                for (java.util.List<?> san : altNames) sans.add(san.get(1).toString());
            }
        } catch (Exception ignored) {}

        return new CertificateExtensionsDto(
                isCA,
                pathLength,
                keyUsages.isEmpty() ? null : keyUsages,
                ekus.isEmpty() ? null : ekus,
                sans.isEmpty() ? null : sans);
    }

    private void writeCertToPem(X509Certificate cert, String pemPath) throws Exception {
        try (PemWriter pw = new PemWriter(new FileWriter(pemPath))) {
            pw.writeObject(new PemObject("CERTIFICATE", cert.getEncoded()));
        }
    }

    private void ensureDirectory() {
        File dir = new File(keystoreDirectory);
        if (!dir.exists()) {
            dir.mkdirs();
        }
    }

    private LocalDateTime toLocalDateTime(Date date) {
        return date.toInstant().atZone(ZoneId.systemDefault()).toLocalDateTime();
    }

    private String getField(X500Name name, String oidName) {
        try {
            var oid = oidName.equals("CN") ? BCStyle.CN : BCStyle.O;
            var rdns = name.getRDNs(oid);
            if (rdns == null || rdns.length == 0) return "Unknown";
            return IETFUtils.valueToString(rdns[0].getFirst().getValue());
        } catch (Exception e) {
            return "Unknown";
        }
    }
}
