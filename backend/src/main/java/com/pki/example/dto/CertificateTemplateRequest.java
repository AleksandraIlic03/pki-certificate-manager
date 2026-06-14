package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class CertificateTemplateRequest {
    private String name;
    private String caIssuerSerialNumber;
    private String cnRegex;
    private String sanRegex;
    private Integer maxTtlDays;
    private List<String> keyUsages;
    private List<String> extendedKeyUsages;
}
