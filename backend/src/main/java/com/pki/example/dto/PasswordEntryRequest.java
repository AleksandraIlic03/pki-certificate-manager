package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PasswordEntryRequest {
    private String siteName;
    private String username;
    private String encryptedPassword;
}
