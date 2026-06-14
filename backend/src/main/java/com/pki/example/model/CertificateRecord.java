package com.pki.example.model;

import lombok.*;

import javax.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "certificate_records")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CertificateRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String serialNumber;

    @Column(nullable = false)
    private String commonName;

    @Column(nullable = false)
    private String organization;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private CertificateType certificateType;

    @Column(nullable = false)
    private LocalDateTime validFrom;

    @Column(nullable = false)
    private LocalDateTime validTo;

    @Column
    private String keystorePath;

    @Column
    private String encryptedKeystorePassword;

    @Column
    private String alias;

    @Column
    private String certPemPath;

    @Column(nullable = false)
    private boolean revoked;

    @Column
    private String revocationReason;

    @Column
    private LocalDateTime revokedAt;

    @ManyToOne
    @JoinColumn(name = "issuer_id")
    private CertificateRecord issuer;

    @ManyToOne
    @JoinColumn(name = "owner_id")
    private User owner;

    @Column(nullable = false, updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();
}