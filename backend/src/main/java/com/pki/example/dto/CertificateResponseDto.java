package com.pki.example.dto;

import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CertificateResponseDto {

    private Long id;
    private String serialNumber;
    private String commonName;
    private String organization;
    private CertificateType certificateType;
    private LocalDateTime validFrom;
    private LocalDateTime validTo;
    private boolean revoked;
    private String revocationReason;
    private LocalDateTime revokedAt;
    private String issuerSerialNumber;
    private String issuerCommonName;
    private String ownerEmail;
    private LocalDateTime createdAt;
    private CertificateExtensionsDto extensions;

    public static CertificateResponseDto from(CertificateRecord record) {
        return from(record, null);
    }

    public static CertificateResponseDto from(CertificateRecord record,
                                               CertificateExtensionsDto extensions) {
        return CertificateResponseDto.builder()
                .id(record.getId())
                .serialNumber(record.getSerialNumber())
                .commonName(record.getCommonName())
                .organization(record.getOrganization())
                .certificateType(record.getCertificateType())
                .validFrom(record.getValidFrom())
                .validTo(record.getValidTo())
                .revoked(record.isRevoked())
                .revocationReason(record.getRevocationReason())
                .revokedAt(record.getRevokedAt())
                .issuerSerialNumber(record.getIssuer() != null ? record.getIssuer().getSerialNumber() : null)
                .issuerCommonName(record.getIssuer() != null ? record.getIssuer().getCommonName() : null)
                .ownerEmail(record.getOwner() != null ? record.getOwner().getEmail() : null)
                .createdAt(record.getCreatedAt())
                .extensions(extensions)
                .build();
    }
}