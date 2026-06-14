package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class PasswordShareResponse {
    private Long shareId;
    private Long entryId;
    private String siteName;
    private String username;
    private String encryptedPassword;
    private String sharedByEmail;
    private LocalDateTime createdAt;
}
