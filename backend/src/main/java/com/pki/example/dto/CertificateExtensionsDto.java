package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CertificateExtensionsDto {
    private Boolean isCA;
    private Integer pathLengthConstraint;
    private List<String> keyUsages;
    private List<String> extendedKeyUsages;
    private List<String> subjectAlternativeNames;
}
