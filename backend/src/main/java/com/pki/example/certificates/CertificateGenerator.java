package com.pki.example.certificates;

import com.pki.example.data.Issuer;
import com.pki.example.data.Subject;
import com.pki.example.dto.IssueCertificateRequest;
import org.bouncycastle.asn1.x509.*;
import org.bouncycastle.cert.X509CertificateHolder;
import org.bouncycastle.cert.X509v3CertificateBuilder;
import org.bouncycastle.cert.jcajce.JcaX509CertificateConverter;
import org.bouncycastle.cert.jcajce.JcaX509ExtensionUtils;
import org.bouncycastle.cert.jcajce.JcaX509v3CertificateBuilder;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.operator.ContentSigner;
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.security.Security;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Component
public class CertificateGenerator {

    public CertificateGenerator() {
        Security.addProvider(new BouncyCastleProvider());
    }

    public static X509Certificate generateCertificate(Subject subject, Issuer issuer,
            Date startDate, Date endDate, String serialNumber) {
        return generateCertificate(subject, issuer, startDate, endDate, serialNumber, null);
    }

    public static X509Certificate generateCertificate(Subject subject, Issuer issuer,
            Date startDate, Date endDate, String serialNumber, IssueCertificateRequest extensions) {
        return generateCertificate(subject, issuer, startDate, endDate, serialNumber, extensions, null);
    }

    public static X509Certificate generateCertificate(Subject subject, Issuer issuer,
            Date startDate, Date endDate, String serialNumber, IssueCertificateRequest extensions,
            String crlUrl) {
        try {
            JcaContentSignerBuilder builder = new JcaContentSignerBuilder("SHA256WithRSAEncryption");
            builder = builder.setProvider("BC");
            ContentSigner contentSigner = builder.build(issuer.getPrivateKey());

            X509v3CertificateBuilder certGen = new JcaX509v3CertificateBuilder(
                    issuer.getX500Name(),
                    new BigInteger(serialNumber),
                    startDate,
                    endDate,
                    subject.getX500Name(),
                    subject.getPublicKey());

            JcaX509ExtensionUtils extUtils = new JcaX509ExtensionUtils();

            certGen.addExtension(Extension.subjectKeyIdentifier, false,
                    extUtils.createSubjectKeyIdentifier(subject.getPublicKey()));

            if (!issuer.getX500Name().equals(subject.getX500Name())) {
                certGen.addExtension(Extension.authorityKeyIdentifier, false,
                        extUtils.createAuthorityKeyIdentifier(issuer.getPublicKey()));
            }

            if (crlUrl != null) {
                org.bouncycastle.asn1.x509.DistributionPoint dp = new org.bouncycastle.asn1.x509.DistributionPoint(
                        new org.bouncycastle.asn1.x509.DistributionPointName(
                                new GeneralNames(new GeneralName(
                                        GeneralName.uniformResourceIdentifier, crlUrl))),
                        null, null);
                certGen.addExtension(Extension.cRLDistributionPoints, false,
                        new org.bouncycastle.asn1.x509.CRLDistPoint(
                                new org.bouncycastle.asn1.x509.DistributionPoint[]{dp}));
            }

            if (extensions != null) {
                addExtensions(certGen, extensions);
            } else {
                certGen.addExtension(Extension.basicConstraints, true, new BasicConstraints(false));
            }

            X509CertificateHolder certHolder = certGen.build(contentSigner);
            JcaX509CertificateConverter certConverter = new JcaX509CertificateConverter();
            certConverter = certConverter.setProvider("BC");
            return certConverter.getCertificate(certHolder);

        } catch (Exception e) {
            e.printStackTrace();
            return null;
        }
    }

    private static void addExtensions(X509v3CertificateBuilder certGen,
            IssueCertificateRequest req) throws Exception {

        // BasicConstraints
        boolean isCA = Boolean.TRUE.equals(req.getIsCA());
        if (isCA) {
            Integer pathLen = req.getPathLengthConstraint();
            if (pathLen != null && pathLen >= 0) {
                certGen.addExtension(Extension.basicConstraints, true, new BasicConstraints(pathLen));
            } else {
                certGen.addExtension(Extension.basicConstraints, true, new BasicConstraints(true));
            }
        } else {
            certGen.addExtension(Extension.basicConstraints, true, new BasicConstraints(false));
        }

        // KeyUsage
        if (req.getKeyUsages() != null && !req.getKeyUsages().isEmpty()) {
            int bits = 0;
            for (String ku : req.getKeyUsages()) {
                switch (ku) {
                    case "DIGITAL_SIGNATURE": bits |= KeyUsage.digitalSignature; break;
                    case "NON_REPUDIATION":   bits |= KeyUsage.nonRepudiation;   break;
                    case "KEY_ENCIPHERMENT":  bits |= KeyUsage.keyEncipherment;  break;
                    case "DATA_ENCIPHERMENT": bits |= KeyUsage.dataEncipherment; break;
                    case "KEY_AGREEMENT":     bits |= KeyUsage.keyAgreement;     break;
                    case "KEY_CERT_SIGN":     bits |= KeyUsage.keyCertSign;      break;
                    case "CRL_SIGN":          bits |= KeyUsage.cRLSign;          break;
                }
            }
            certGen.addExtension(Extension.keyUsage, true, new KeyUsage(bits));
        }

        // ExtendedKeyUsage
        if (req.getExtendedKeyUsages() != null && !req.getExtendedKeyUsages().isEmpty()) {
            List<KeyPurposeId> ekus = new ArrayList<>();
            for (String eku : req.getExtendedKeyUsages()) {
                switch (eku) {
                    case "SERVER_AUTH":       ekus.add(KeyPurposeId.id_kp_serverAuth);       break;
                    case "CLIENT_AUTH":       ekus.add(KeyPurposeId.id_kp_clientAuth);       break;
                    case "EMAIL_PROTECTION":  ekus.add(KeyPurposeId.id_kp_emailProtection);  break;
                    case "CODE_SIGNING":      ekus.add(KeyPurposeId.id_kp_codeSigning);      break;
                    case "TIME_STAMPING":     ekus.add(KeyPurposeId.id_kp_timeStamping);     break;
                    case "OCSP_SIGNING":      ekus.add(KeyPurposeId.id_kp_OCSPSigning);      break;
                }
            }
            if (!ekus.isEmpty()) {
                certGen.addExtension(Extension.extendedKeyUsage, false,
                        new ExtendedKeyUsage(ekus.toArray(new KeyPurposeId[0])));
            }
        }

        // SubjectAlternativeNames
        if (req.getSubjectAlternativeNames() != null && !req.getSubjectAlternativeNames().isEmpty()) {
            List<GeneralName> gns = new ArrayList<>();
            for (String san : req.getSubjectAlternativeNames()) {
                if (san.startsWith("dns:"))
                    gns.add(new GeneralName(GeneralName.dNSName, san.substring(4)));
                else if (san.startsWith("ip:"))
                    gns.add(new GeneralName(GeneralName.iPAddress, san.substring(3)));
                else if (san.startsWith("email:"))
                    gns.add(new GeneralName(GeneralName.rfc822Name, san.substring(6)));
                else if (san.startsWith("uri:"))
                    gns.add(new GeneralName(GeneralName.uniformResourceIdentifier, san.substring(4)));
            }
            if (!gns.isEmpty()) {
                certGen.addExtension(Extension.subjectAlternativeName, false,
                        new GeneralNames(gns.toArray(new GeneralName[0])));
            }
        }
    }
}
