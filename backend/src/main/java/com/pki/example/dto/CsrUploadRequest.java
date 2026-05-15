package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CsrUploadRequest {
    private String csrPem;
    private String caSerialNumber;
    private int durationDays;
}
