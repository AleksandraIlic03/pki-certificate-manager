package com.pki.example.service;

import com.pki.example.model.PasswordResetToken;
import com.pki.example.model.User;
import com.pki.example.repository.PasswordResetTokenRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class PasswordResetService {

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final TokenService tokenService;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;

    @Value("${app.activation-token.expiry-hours:24}")
    private int tokenExpiryHours;

    @Transactional
    public void requestPasswordReset(String email) {
        User user = userRepository.findByEmail(email.toLowerCase().strip())
                .orElseThrow(() -> new IllegalArgumentException("Korisnik sa tim emailom ne postoji."));

        String rawToken = tokenService.generateRawToken();
        String tokenHash = tokenService.hashToken(rawToken);

        PasswordResetToken resetToken = PasswordResetToken.builder()
                .tokenHash(tokenHash)
                .user(user)
                .expiresAt(LocalDateTime.now().plusHours(tokenExpiryHours))
                .used(false)
                .build();

        resetTokenRepository.save(resetToken);

        emailService.sendPasswordResetEmail(user.getEmail(), rawToken);
        auditLogService.logPasswordResetRequest(user.getEmail());
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        String tokenHash = tokenService.hashToken(rawToken);

        PasswordResetToken token = resetTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("Nevažeći token za reset lozinke."));

        if (token.isExpired()) {
            throw new IllegalArgumentException("Token je istekao. Zatražite novi link.");
        }

        if (token.isUsed()) {
            throw new IllegalArgumentException("Token je već iskorišćen.");
        }

        token.setUsed(true);
        resetTokenRepository.save(token);

        User user = token.getUser();
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        auditLogService.logPasswordResetComplete(user.getEmail());
    }
}
