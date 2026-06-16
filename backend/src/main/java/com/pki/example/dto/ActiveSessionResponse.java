package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class ActiveSessionResponse {
    private final String jti;
    private final String ipAddress;
    private final String deviceInfo;
    private final LocalDateTime createdAt;
    private final LocalDateTime lastActivity;
    private final boolean currentSession;
}
