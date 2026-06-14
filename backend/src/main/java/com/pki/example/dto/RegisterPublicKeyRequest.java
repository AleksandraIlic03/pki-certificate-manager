package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;

@Getter
@Setter
public class RegisterPublicKeyRequest {
    @NotBlank(message = "Public key PEM is required")
    @Size(max = 8192, message = "Public key PEM must not exceed 8192 characters")
    private String publicKeyPem;
}
