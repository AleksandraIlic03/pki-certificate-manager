package com.pki.example.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class IssueCertificateRequest {

    // X500Name fields
    private String commonName;
    private String surname;
    private String givenName;
    private String organization;
    private String organizationalUnit;
    private String country;
    private String state;
    private String locality;
    private String email;
    private String uid;

    // Certificate metadata
    private String certificateType;       // ROOT, INTERMEDIATE, END_ENTITY
    private String validFrom;             // "yyyy-MM-dd"
    private String validTo;               // "yyyy-MM-dd"
    private String issuerSerialNumber;    // null for ROOT
    private String ownerEmail;            // optinal, admin može da doda email vlasnika certifikata

    // Extensions
    private Boolean isCA;
    private Integer pathLengthConstraint; // -1 = unlimited, null = unlimited
    private List<String> keyUsages;       // DIGITAL_SIGNATURE, KEY_CERT_SIGN, CRL_SIGN, ...
    private List<String> extendedKeyUsages; // SERVER_AUTH, CLIENT_AUTH, EMAIL_PROTECTION, ...
    private List<String> subjectAlternativeNames; // "dns:example.com", "ip:1.2.3.4", "email:a@b.com"

    private Long templateId; // optional — if set, CN is validated against template's cnRegex
}
