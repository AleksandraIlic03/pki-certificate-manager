package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@AllArgsConstructor
public class CertificateTemplateResponse {
    private Long id;
    private String name;
    private String caIssuerSerialNumber;
    private String cnRegex;
    private String sanRegex;
    private Integer maxTtlDays;
    private List<String> keyUsages;
    private List<String> extendedKeyUsages;
    private String ownerEmail;
    private LocalDateTime createdAt;
}
