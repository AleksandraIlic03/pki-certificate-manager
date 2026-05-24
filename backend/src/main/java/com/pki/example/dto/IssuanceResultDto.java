package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class IssuanceResultDto {
    private CertificateResponseDto certificate;
}
