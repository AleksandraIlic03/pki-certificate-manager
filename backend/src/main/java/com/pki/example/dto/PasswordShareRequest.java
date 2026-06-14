package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PasswordShareRequest {
    private String recipientEmail;
    private String encryptedPassword;
}
