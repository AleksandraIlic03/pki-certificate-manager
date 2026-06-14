package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;
import javax.validation.constraints.Size;

@Getter
@Setter
public class RevokeCertificateRequest {
    @Size(max = 500, message = "Revocation reason must not exceed 500 characters")
    private String reason;
}
