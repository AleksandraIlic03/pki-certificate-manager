package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class TotpSetupResponse {
    private String secret;
    private String qrCodeUrl;
}
