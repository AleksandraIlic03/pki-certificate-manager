package com.pki.example.model;

import lombok.*;

import javax.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "csr_requests")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CsrRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String csrPem;

    @Column
    private String commonName;

    @Column
    private String organization;

    @Column
    private String country;

    @Column
    private String state;

    @Column
    private String locality;

    @Column
    private String organizationalUnit;

    @Column
    private String email;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private CsrStatus status;

    @Column
    private String selectedCaSerialNumber;

    @Column
    private int requestedDurationDays;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column
    private String issuedCertificateSerialNumber;

    @Column(nullable = false, updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();
}
