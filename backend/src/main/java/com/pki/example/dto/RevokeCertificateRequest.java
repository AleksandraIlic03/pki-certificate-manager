package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RevokeCertificateRequest {
    private String reason;
}
