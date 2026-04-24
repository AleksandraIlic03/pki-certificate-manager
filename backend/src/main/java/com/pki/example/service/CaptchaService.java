package com.pki.example.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class CaptchaService {

    @Value("${app.recaptcha.secret}")
    private String recaptchaSecret;

    // Google reCAPTCHA v2 API endpoint za verifikaciju tokena
    private static final String VERIFY_URL =
            "https://www.google.com/recaptcha/api/siteverify";

    private final RestTemplate restTemplate;

    // Verifikuje reCAPTCHA token koji je klijent poslao
    public boolean verify(String captchaToken) {
        if (captchaToken == null || captchaToken.isBlank()) {
            return false;
        }

        String url = VERIFY_URL + "?secret=" + recaptchaSecret + "&response=" + captchaToken;

        try {
            Map<?, ?> response = restTemplate.postForObject(url, null, Map.class);
            if (response == null) return false;
            return Boolean.TRUE.equals(response.get("success"));
        } catch (Exception e) {
            return false;
        }
    }
}
