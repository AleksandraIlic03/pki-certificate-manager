package com.pki.example.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Getter;

@Getter
@JsonInclude(JsonInclude.Include.NON_NULL)
public class LoginResponse {

    private final String token;
    private final String email;
    private final String role;
    private final boolean requires2FA;
    private final String tempToken;

    // Uspešan login bez 2FA
    public LoginResponse(String token, String email, String role) {
        this.token = token;
        this.email = email;
        this.role = role;
        this.requires2FA = false;
        this.tempToken = null;
    }

    // Login zahteva 2FA korak
    public static LoginResponse twoFactorRequired(String tempToken) {
        return new LoginResponse(tempToken);
    }

    private LoginResponse(String tempToken) {
        this.token = null;
        this.email = null;
        this.role = null;
        this.requires2FA = true;
        this.tempToken = tempToken;
    }
}
