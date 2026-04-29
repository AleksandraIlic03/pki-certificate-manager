package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class PasswordEntryResponse {
    private Long id;
    private String siteName;
    private String username;
    private String encryptedPassword;
    private LocalDateTime createdAt;
}
