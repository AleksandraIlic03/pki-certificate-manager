package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class IssuanceResultDto {
    // informacije o izdatom certifikatu
    private CertificateResponseDto certificate;

    // pem format za privatni ključ
    // ako je EE certifikat, inače null
    private String privateKeyPem;
}
