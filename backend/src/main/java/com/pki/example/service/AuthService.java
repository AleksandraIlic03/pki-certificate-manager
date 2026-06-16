package com.pki.example.service;

import com.pki.example.dto.*;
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
    private final TotpService totpService;
    private final AuditLogService auditLogService;
    private final ActiveSessionService activeSessionService;
    private final AesEncryptionService aesEncryptionService;

    @Value("${app.activation-token.expiry-hours:24}")
    private int tokenExpiryHours;

    @Transactional
    public void register(RegisterRequest request) {

        List<String> errors = validator.validate(request);
        if (!errors.isEmpty()) {
            throw new IllegalArgumentException(String.join(" | ", errors));
        }

        if (userRepository.existsByEmail(request.getEmail().toLowerCase())) {
            throw new IllegalArgumentException("Email is already used.");
        }

        String passwordHash = passwordEncoder.encode(request.getPassword());

        User user = User.builder()
                .email(request.getEmail().toLowerCase().strip())
                .password(passwordHash)
                .firstName(request.getFirstName().strip())
                .lastName(request.getLastName().strip())
                .organization(request.getOrganization().strip())
                .active(false)
                .build();

        userRepository.save(user);

        String rawToken = tokenService.generateRawToken();
        String tokenHash = tokenService.hashToken(rawToken);

        ActivationToken activationToken = ActivationToken.builder()
                .tokenHash(tokenHash)
                .user(user)
                .expiresAt(LocalDateTime.now().plusHours(tokenExpiryHours))
                .used(false)
                .build();

        tokenRepository.save(activationToken);

        emailService.sendActivationEmail(user.getEmail(), rawToken);
        auditLogService.logRegistration(user.getEmail());
    }

    @Transactional
    public void activateAccount(String rawToken) {

        String tokenHash = tokenService.hashToken(rawToken);

        ActivationToken token = tokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("No valid activation token found."));

        if (token.isExpired()) {
            throw new IllegalArgumentException("Activation token has expired. Please register again.");
        }

        if (token.isUsed()) {
            throw new IllegalArgumentException("Activation token has already been used.");
        }

        token.setUsed(true);
        tokenRepository.save(token);

        User user = token.getUser();
        user.setActive(true);
        userRepository.save(user);

        auditLogService.logAccountActivation(user.getEmail());
    }

    @Transactional
    public LoginResponse login(LoginRequest request, String ipAddress, String userAgent) {

        if (!captchaService.verify(request.getCaptchaToken())) {
            throw new IllegalArgumentException("CAPTCHA is not successful.");
        }

        String email = request.getEmail().toLowerCase().strip();

        User user = userRepository.findByEmail(email).orElse(null);

        if (user == null || !user.isActive() || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            auditLogService.logLoginFailure(email, "Invalid credentials or inactive account");
            throw new IllegalArgumentException("No valid email or password.");
        }

        // Ako je 2FA uključen, vrati privremeni token umesto pravog JWT
        if (user.isTotpEnabled()) {
            String tempToken = jwtService.generateTempToken(user.getEmail());
            return LoginResponse.twoFactorRequired(tempToken);
        }

        auditLogService.logLoginSuccess(user.getEmail());
        String token = jwtService.generateToken(user.getEmail(), user.getRole().name());
        activeSessionService.createSession(jwtService.extractJti(token), email, ipAddress, userAgent);
        return new LoginResponse(token, user.getEmail(), user.getRole().name(), user.isMustChangePassword());
    }

    // Generiše novi TOTP secret i čuva ga u bazi (bez aktivacije)
    @Transactional
    public TotpSetupResponse initiate2faSetup(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        String secret = totpService.generateSecret();
        try {
            user.setTotpSecret(aesEncryptionService.encrypt(secret));
        } catch (Exception e) {
            throw new RuntimeException("Failed to encrypt TOTP secret", e);
        }
        userRepository.save(user);

        String qrCodeUrl = totpService.getQrCodeUrl(email, secret);
        return new TotpSetupResponse(secret, qrCodeUrl);
    }

    // Verifikuje TOTP kod i aktivira 2FA
    @Transactional
    public void enable2fa(String email, String code) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (user.getTotpSecret() == null) {
            throw new IllegalArgumentException("2FA setup has not been initiated. Call /setup first.");
        }

        String decryptedSecret;
        try {
            decryptedSecret = aesEncryptionService.decrypt(user.getTotpSecret());
        } catch (Exception e) {
            throw new RuntimeException("Failed to decrypt TOTP secret", e);
        }
        if (!totpService.verifyCode(decryptedSecret, code)) {
            throw new IllegalArgumentException("Invalid TOTP code.");
        }

        user.setTotpEnabled(true);
        userRepository.save(user);
        auditLogService.log2faSetup(email, "ENABLED");
    }

    // Prima privremeni token + TOTP kod i vraća pravi JWT
    @Transactional
    public LoginResponse verifyTotpAndLogin(TotpLoginRequest request, String ipAddress, String userAgent) {
        String tempToken = request.getTempToken();

        if (!jwtService.isTokenValid(tempToken) || !jwtService.isTempToken(tempToken)) {
            throw new IllegalArgumentException("Invalid or expired session. Please log in again.");
        }

        String email = jwtService.extractEmail(tempToken);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        String decryptedTotpSecret;
        try {
            decryptedTotpSecret = aesEncryptionService.decrypt(user.getTotpSecret());
        } catch (Exception e) {
            throw new RuntimeException("Failed to decrypt TOTP secret", e);
        }
        if (!totpService.verifyCode(decryptedTotpSecret, request.getCode())) {
            auditLogService.log2faLoginFailure(email, "Invalid TOTP code");
            throw new IllegalArgumentException("Invalid TOTP code.");
        }

        auditLogService.log2faLoginSuccess(email);
        String jwt = jwtService.generateToken(user.getEmail(), user.getRole().name());
        activeSessionService.createSession(jwtService.extractJti(jwt), email, ipAddress, userAgent);
        return new LoginResponse(jwt, user.getEmail(), user.getRole().name());
    }

    // Deaktivira 2FA nakon verifikacije koda
    @Transactional
    public void disable2fa(String email, String code) throws Exception {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (!user.isTotpEnabled()) {
            throw new IllegalArgumentException("2FA is not enabled for this account.");
        }

        if (!totpService.verifyCode(aesEncryptionService.decrypt(user.getTotpSecret()), code)) {
            throw new IllegalArgumentException("Invalid TOTP code.");
        }

        user.setTotpEnabled(false);
        user.setTotpSecret(null);
        userRepository.save(user);
        auditLogService.log2faSetup(email, "DISABLED");
    }

    @Transactional
    public void changeFirstPassword(String email, String newPassword) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Korisnik nije pronađen."));

        if (!user.isMustChangePassword()) {
            throw new IllegalArgumentException("Promena lozinke nije potrebna.");
        }

        if (newPassword == null || newPassword.length() < 8 || newPassword.length() > 64) {
            throw new IllegalArgumentException("Lozinka mora biti između 8 i 64 karaktera.");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(false);
        userRepository.save(user);
        auditLogService.logPasswordResetComplete(email);
    }

    // Vraća status 2FA za trenutnog korisnika
    @Transactional(readOnly = true)
    public boolean get2faStatus(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return user.isTotpEnabled();
    }
}
