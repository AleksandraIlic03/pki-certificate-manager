package com.pki.example.service;

import com.pki.example.dto.LoginRequest;
import com.pki.example.dto.LoginResponse;
import com.pki.example.dto.RegisterRequest;
import com.pki.example.model.ActivationToken;
import com.pki.example.model.User;
import com.pki.example.repository.ActivationTokenRepository;
import com.pki.example.repository.UserRepository;
import com.pki.example.validation.RegisterRequestValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final ActivationTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final EmailService emailService;
    private final JwtService jwtService;
    private final CaptchaService captchaService;
    private final RegisterRequestValidator validator;

    @Value("${app.activation-token.expiry-hours:24}")
    private int tokenExpiryHours;

    @Transactional
    public void register(RegisterRequest request) {

        // validacija svih polja
        List<String> errors = validator.validate(request);
        if (!errors.isEmpty()) {
            throw new IllegalArgumentException(String.join(" | ", errors));
        }

        // proveravamo da li email vec postoji
        if (userRepository.existsByEmail(request.getEmail().toLowerCase())) {
            throw new IllegalArgumentException("Email is already used.");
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
                .orElseThrow(() -> new IllegalArgumentException("No valid activation token found."));

        // proveri da li jos vazi
        if (token.isExpired()) {
            throw new IllegalArgumentException("Activation token has expired. Please register again.");
        }

        // proveri da li je vec iskorišćen
        if (token.isUsed()) {
            throw new IllegalArgumentException("Activation token has already been used.");
        }

        // token je sada iskorišćen
        token.setUsed(true);
        tokenRepository.save(token);

        // aktiviramo nalog korisnika
        User user = token.getUser();
        user.setActive(true);
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {

        if (!captchaService.verify(request.getCaptchaToken())) {
           throw new IllegalArgumentException("CAPTCHA is not successful.");
        }

        // Pronađi korisnika po emailu
        User user = userRepository.findByEmail(request.getEmail().toLowerCase().strip())
                .orElseThrow(() -> new IllegalArgumentException("No valid email or password."));

        // Proveri da li je nalog aktiviran
        if (!user.isActive()) {
            throw new IllegalArgumentException("Account is not activated. Please check your email for the activation link.");
        }

        // Proveri lozinku
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("No valid email or password.");
        }

        // Generiši JWT token
        String token = jwtService.generateToken(user.getEmail(), user.getRole().name());

        return new LoginResponse(token, user.getEmail(), user.getRole().name());
    }

}
