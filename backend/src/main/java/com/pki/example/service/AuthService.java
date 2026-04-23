package com.pki.example.service;

import com.pki.example.dto.RegisterRequest;
import com.pki.example.model.ActivationToken;
import com.pki.example.model.User;
import com.pki.example.repository.ActivationTokenRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import javax.transaction.Transactional;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final ActivationTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final EmailService emailService;

    @Value("${app.activation-token.expiry-hours:24}")
    private int tokenExpiryHours;

    @Transactional
    public void register(RegisterRequest request) {
        // proveravamo da li email vec postoji
        if (userRepository.existsByEmail(request.getEmail().toLowerCase())) {
            throw new IllegalArgumentException("Email je već registrovan.");
        }

        // hashujemo lozinku pre cuvanja
        String passwordHash = passwordEncoder.encode(request.getPassword());

        // kreiramo korisnika
        User user = User.builder()
                .email(request.getEmail().toLowerCase().strip())
                .password(passwordHash)
                .firstName(request.getFirstName().strip())
                .lastName(request.getLastName().strip())
                .organization(request.getOrganization().strip())
                .active(false)
                .build();

        userRepository.save(user);

        // generisemo token, hashujemo ga i cuvamo u bazi da bismo mogli da proverimo kasnije kada korisnik klikne na link
        String rawToken = tokenService.generateRawToken();
        String tokenHash = tokenService.hashToken(rawToken);

        ActivationToken activationToken = ActivationToken.builder()
                .tokenHash(tokenHash)
                .user(user)
                .expiresAt(LocalDateTime.now().plusHours(tokenExpiryHours))
                .used(false)
                .build();

        tokenRepository.save(activationToken);

        // posaljemo email sa raw tokenom
        emailService.sendActivationEmail(user.getEmail(), rawToken);
    }

    @Transactional
    public void activateAccount(String rawToken) {

        // hashujemo token koji je korisnik poslao da bismo mogli da ga uporedimo sa hashom u bazi
        String tokenHash = tokenService.hashToken(rawToken);

        ActivationToken token = tokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("Nevažeći aktivacioni link."));

        // proveri da li jos vazi
        if (token.isExpired()) {
            throw new IllegalArgumentException("Aktivacioni link je istekao.");
        }

        // proveri da li je vec iskorišćen
        if (token.isUsed()) {
            throw new IllegalArgumentException("Aktivacioni link je već iskorišćen.");
        }

        // token je sada iskorišćen
        token.setUsed(true);
        tokenRepository.save(token);

        // aktiviramo nalog korisnika
        User user = token.getUser();
        user.setActive(true);
        userRepository.save(user);
    }

}
