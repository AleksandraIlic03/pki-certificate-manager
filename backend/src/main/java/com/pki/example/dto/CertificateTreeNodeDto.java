package com.pki.example.dto;

import java.util.List;

public class CertificateTreeNodeDto {
    public String serialNumber;
    public String commonName;
    public String certificateType;
    public String validTo;
    public boolean revoked;
    public List<CertificateTreeNodeDto> children;

    public CertificateTreeNodeDto(String serialNumber, String commonName,
                                  String certificateType, String validTo,
                                  boolean revoked, List<CertificateTreeNodeDto> children) {
        this.serialNumber = serialNumber;
        this.commonName = commonName;
        this.certificateType = certificateType;
        this.validTo = validTo;
        this.revoked = revoked;
        this.children = children;
    }
}