package com.pki.example.config;

import com.pki.example.certificates.CertificateGenerator;
import com.pki.example.data.Issuer;
import com.pki.example.data.Subject;
import com.pki.example.dto.IssueCertificateRequest;
import org.bouncycastle.asn1.x500.X500Name;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.util.io.pem.PemObject;
import org.bouncycastle.util.io.pem.PemWriter;

import java.io.File;
import java.io.FileOutputStream;
import java.io.FileWriter;
import java.math.BigInteger;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.Calendar;
import java.util.Date;
import java.util.List;

public class TlsCertBootstrap {

    private static final String KEYSTORE_DIR    = "keystores";
    private static final String FRONTEND_DIR    = "../frontend";
    private static final String SERVER_KEYSTORE = KEYSTORE_DIR + "/server-tls.p12";
    private static final String CLIENT_KEYSTORE = KEYSTORE_DIR + "/keystore_client.p12";
    private static final String ROOT_CA_CRT     = KEYSTORE_DIR + "/root-ca.crt";
    private static final String CLIENT_CRT      = FRONTEND_DIR + "/client.crt";
    private static final String CLIENT_KEY      = FRONTEND_DIR + "/client.key";
    static final String         KEYSTORE_PASSWORD = "TlsKeystorePass123!";
    static final String         SERVER_ALIAS      = "my_server_alias";

    public static void generateIfNeeded() {
        Security.addProvider(new BouncyCastleProvider());

        boolean allExist = new File(SERVER_KEYSTORE).exists()
                && new File(CLIENT_KEYSTORE).exists()
                && new File(ROOT_CA_CRT).exists()
                && new File(CLIENT_CRT).exists()
                && new File(CLIENT_KEY).exists();
        if (allExist) {
            System.out.println("[TLS] Svi sertifikati vec postoje, preskacemo generisanje.");
            return;
        }

        try {
            new File(KEYSTORE_DIR).mkdirs();
            System.out.println("[TLS] Generisanje PKI sertifikata...");

            // === ROOT CA ===
            KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA", "BC");
            kpg.initialize(4096);
            KeyPair rootKeyPair = kpg.generateKeyPair();

            X500Name rootDn = new X500Name("CN=PKI-Root-CA,O=PKI System,OU=Security,C=RS");
            Date now = new Date();
            Calendar cal = Calendar.getInstance();
            cal.add(Calendar.YEAR, 10);

            Issuer rootAsIssuer = new Issuer(rootKeyPair.getPrivate(), rootKeyPair.getPublic(), rootDn);
            Subject rootAsSubject = new Subject(rootKeyPair.getPublic(), rootDn);

            IssueCertificateRequest rootExt = new IssueCertificateRequest();
            rootExt.setIsCA(true);
            rootExt.setKeyUsages(List.of("KEY_CERT_SIGN", "CRL_SIGN", "DIGITAL_SIGNATURE"));

            X509Certificate rootCert = CertificateGenerator.generateCertificate(
                    rootAsSubject, rootAsIssuer, now, cal.getTime(),
                    BigInteger.valueOf(System.currentTimeMillis()).toString(), rootExt);

            writePem(rootCert, ROOT_CA_CRT);
            System.out.println("[TLS] Root CA: " + ROOT_CA_CRT);

            // === SERVER SERTIFIKAT ===
            kpg = KeyPairGenerator.getInstance("RSA", "BC");
            kpg.initialize(2048);
            KeyPair serverKeyPair = kpg.generateKeyPair();

            X500Name serverDn = new X500Name("CN=localhost,O=PKI System,OU=Security,C=RS");
            cal.setTime(now);
            cal.add(Calendar.YEAR, 2);

            Subject serverSubject = new Subject(serverKeyPair.getPublic(), serverDn);

            IssueCertificateRequest serverExt = new IssueCertificateRequest();
            serverExt.setIsCA(false);
            serverExt.setKeyUsages(List.of("DIGITAL_SIGNATURE", "KEY_ENCIPHERMENT"));
            serverExt.setExtendedKeyUsages(List.of("SERVER_AUTH"));
            serverExt.setSubjectAlternativeNames(List.of("dns:localhost", "ip:127.0.0.1"));

            X509Certificate serverCert = CertificateGenerator.generateCertificate(
                    serverSubject, rootAsIssuer, now, cal.getTime(),
                    BigInteger.valueOf(System.currentTimeMillis() + 1).toString(), serverExt);

            storeP12(SERVER_KEYSTORE, SERVER_ALIAS, serverKeyPair.getPrivate(),
                    new X509Certificate[]{serverCert, rootCert});
            System.out.println("[TLS] Server keystore: " + SERVER_KEYSTORE);

            // === KLIJENTSKI SERTIFIKAT ===
            kpg = KeyPairGenerator.getInstance("RSA", "BC");
            kpg.initialize(2048);
            KeyPair clientKeyPair = kpg.generateKeyPair();

            X500Name clientDn = new X500Name("CN=PKI-Client,O=PKI System,OU=Security,C=RS");
            cal.setTime(now);
            cal.add(Calendar.YEAR, 1);

            Subject clientSubject = new Subject(clientKeyPair.getPublic(), clientDn);

            IssueCertificateRequest clientExt = new IssueCertificateRequest();
            clientExt.setIsCA(false);
            clientExt.setKeyUsages(List.of("DIGITAL_SIGNATURE", "NON_REPUDIATION"));
            clientExt.setExtendedKeyUsages(List.of("CLIENT_AUTH"));

            X509Certificate clientCert = CertificateGenerator.generateCertificate(
                    clientSubject, rootAsIssuer, now, cal.getTime(),
                    BigInteger.valueOf(System.currentTimeMillis() + 2).toString(), clientExt);

            storeP12(CLIENT_KEYSTORE, "my_client_alias", clientKeyPair.getPrivate(),
                    new X509Certificate[]{clientCert, rootCert});
            System.out.println("[TLS] Client keystore: " + CLIENT_KEYSTORE);

            // React dev server treba SERVER_AUTH EKU i SAN=localhost — izvozimo server cert/key,
            // ne client cert (CLIENT_AUTH bez SAN → Chrome odbija kao hostname mismatch)
            writePem(serverCert, CLIENT_CRT);
            writePrivateKeyPem(serverKeyPair.getPrivate(), CLIENT_KEY);
            System.out.println("[TLS] React SSL fajlovi: " + CLIENT_CRT + ", " + CLIENT_KEY);

        } catch (Exception e) {
            throw new RuntimeException("Greska pri generisanju TLS sertifikata", e);
        }
    }

    private static void storeP12(String path, String alias, PrivateKey key,
                                  X509Certificate[] chain) throws Exception {
        // Koristimo Java SunJSSE provider (ne BC) — Tomcat mora da pročita ovaj keystore
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        ks.setKeyEntry(alias, key, KEYSTORE_PASSWORD.toCharArray(), chain);
        try (FileOutputStream fos = new FileOutputStream(path)) {
            ks.store(fos, KEYSTORE_PASSWORD.toCharArray());
        }
    }

    private static void writePem(X509Certificate cert, String path) throws Exception {
        try (PemWriter pw = new PemWriter(new FileWriter(path))) {
            pw.writeObject(new PemObject("CERTIFICATE", cert.getEncoded()));
        }
    }

    private static void writePrivateKeyPem(PrivateKey key, String path) throws Exception {
        try (PemWriter pw = new PemWriter(new FileWriter(path))) {
            pw.writeObject(new PemObject("PRIVATE KEY", key.getEncoded()));
        }
    }
}
