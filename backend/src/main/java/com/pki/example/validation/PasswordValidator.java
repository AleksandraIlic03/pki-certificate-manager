package com.pki.example.validation;

import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;

@Component
public class PasswordValidator {

    // MFA nije omogućen - minimum 15 karaktera
    // MFA je omogućen  - minimum 8 karaktera
    private static final int MIN_LENGTH_WITHOUT_MFA = 15;
    private static final int MIN_LENGTH_WITH_MFA = 8;

    // maksimum 64 karaktera
    private static final int MAX_LENGTH = 64;

    private static final String HIBP_API_URL = "https://api.pwnedpasswords.com/range/";

    private final RestTemplate restTemplate;

    public PasswordValidator(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public List<String> validate(String password, String confirmPassword, boolean mfaEnabled) {
        List<String> errors = new ArrayList<>();

        if (password == null || password.isEmpty()) {
            errors.add("Password cannot be empty.");
            return errors;
        }

        // ako je MFA omogućen, dozvoljavamo kraće lozinke
        int minLength = mfaEnabled ? MIN_LENGTH_WITH_MFA : MIN_LENGTH_WITHOUT_MFA;
        if (password.length() < minLength) {
            errors.add(String.format(
                    "Password must have at least %d characters%s.",
                    minLength,
                    mfaEnabled ? " (MFA is enabled)" : " (MFA is not enabled)"
            ));
        }

        // ograničavamo dužinu lozinke da bismo izbegli potencijalne DoS napade i probleme sa performansama
        if (password.length() > MAX_LENGTH) {
            errors.add(String.format(
                    "Password must not be longer than %d characters. " +
                            "Note: password is NOT truncated — please enter a shorter password.",
                    MAX_LENGTH
            ));
        }

        if (!password.equals(confirmPassword)) {
            errors.add("Passwords do not match.");
        }

        // HIBP provera kompromitovanih lozinki (k-anonymity)
        if (password.length() <= MAX_LENGTH) {
            try {
                if (isPwned(password)) {
                    errors.add(
                            "This password has been found in compromised database. " +
                                    "Please choose a different password."
                    );
                }
            } catch (Exception e) {
                // Ako HIBP API nije dostupan, ne blokiraj korisnika
            }
        }

        return errors;
    }

    public boolean isValid(String password, String confirmPassword, boolean mfaEnabled) {
        return validate(password, confirmPassword, mfaEnabled).isEmpty();
    }

    // proverava da li je lozinka kompromitovana koristeći HIBP API.
    // koristi k-anonymity model: šalje samo prvih 5 karaktera SHA-1 heša.
    private boolean isPwned(String password) throws NoSuchAlgorithmException {
        // SHA-1 heš lozinke
        String sha1 = sha1Hex(password).toUpperCase();
        String prefix = sha1.substring(0, 5);
        String suffix = sha1.substring(5);

        String response = restTemplate.getForObject(HIBP_API_URL + prefix, String.class);
        if (response == null) return false;

        for (String line : response.split("\r?\n")) {
            String[] parts = line.split(":");
            if (parts.length == 2 && parts[0].equalsIgnoreCase(suffix)) {
                return true;
            }
        }
        return false;
    }

    private String sha1Hex(String input) throws NoSuchAlgorithmException {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        byte[] bytes = md.digest(input.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}