package com.pki.example.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class CsrResponseDto {
    private Long id;
    private String commonName;
    private String organization;
    private String country;
    private String state;
    private String locality;
    private String organizationalUnit;
    private String email;
    private String status;
    private String selectedCaSerialNumber;
    private int requestedDurationDays;
    private LocalDateTime createdAt;
}
