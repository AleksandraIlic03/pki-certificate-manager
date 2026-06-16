package com.pki.example.service;

import com.pki.example.dto.ActiveSessionResponse;
import com.pki.example.model.ActiveSession;
import com.pki.example.model.User;
import com.pki.example.repository.ActiveSessionRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ActiveSessionService {

    private final ActiveSessionRepository activeSessionRepository;
    private final UserRepository userRepository;

    // In-memory skup eksplicitno opozvanih JTI-jeva.
    // Rešava konflikt između "nikad nije bio u bazi" (stari token → propusti) i
    // "bio je u bazi ali opozvan" (odbij). Red se odmah briše iz DB, a JTI ostaje
    // u ovom setu dok token ne istekne.
    private final Set<String> revokedJtis = Collections.newSetFromMap(new ConcurrentHashMap<>());

    @Value("${app.jwt.expiration-ms}")
    private long jwtExpirationMs;

    @Transactional
    public void createSession(String jti, String email, String ipAddress, String userAgent) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        ActiveSession session = ActiveSession.builder()
                .jti(jti)
                .user(user)
                .ipAddress(ipAddress)
                .deviceInfo(parseDeviceInfo(userAgent))
                .createdAt(LocalDateTime.now())
                .lastActivity(LocalDateTime.now())
                .expiresAt(LocalDateTime.now().plusSeconds(jwtExpirationMs / 1000))
                .build();

        activeSessionRepository.save(session);
    }

    @Transactional(readOnly = true)
    public List<ActiveSessionResponse> getSessionsForUser(String email, String currentJti) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        return activeSessionRepository.findByUserOrderByLastActivityDesc(user).stream()
                .filter(s -> s.getExpiresAt().isAfter(LocalDateTime.now()))
                .map(s -> new ActiveSessionResponse(
                        s.getJti(),
                        s.getIpAddress(),
                        s.getDeviceInfo(),
                        s.getCreatedAt(),
                        s.getLastActivity(),
                        s.getJti().equals(currentJti)
                ))
                .collect(Collectors.toList());
    }

    @Transactional
    public void revokeSession(String jti, String email) {
        ActiveSession session = activeSessionRepository.findById(jti)
                .orElseThrow(() -> new IllegalArgumentException("Session not found"));

        if (!session.getUser().getEmail().equals(email)) {
            throw new SecurityException("Cannot revoke another user's session");
        }

        revokedJtis.add(jti);
        activeSessionRepository.deleteById(jti);
    }

    public boolean isSessionValid(String jti) {
        if (revokedJtis.contains(jti)) return false;
        return activeSessionRepository.findById(jti)
                .map(s -> s.getExpiresAt().isAfter(LocalDateTime.now()))
                .orElse(true); // nije u bazi = star/netrackovan token, propusti
    }

    @Transactional
    public void touchSession(String jti) {
        activeSessionRepository.findById(jti).ifPresent(s -> {
            s.setLastActivity(LocalDateTime.now());
            activeSessionRepository.save(s);
        });
    }

    @Scheduled(fixedRate = 3600000)
    @Transactional
    public void cleanExpiredSessions() {
        activeSessionRepository.deleteByExpiresAtBefore(LocalDateTime.now());
    }

    private String parseDeviceInfo(String userAgent) {
        if (userAgent == null || userAgent.isBlank()) return "Unknown device";

        String browser = "Unknown browser";
        String os = "Unknown OS";

        if (userAgent.contains("Chrome") && !userAgent.contains("Edg")) browser = "Chrome";
        else if (userAgent.contains("Firefox")) browser = "Firefox";
        else if (userAgent.contains("Safari") && !userAgent.contains("Chrome")) browser = "Safari";
        else if (userAgent.contains("Edg")) browser = "Edge";
        else if (userAgent.contains("OPR") || userAgent.contains("Opera")) browser = "Opera";

        if (userAgent.contains("Windows NT")) os = "Windows";
        else if (userAgent.contains("Mac OS X")) os = "macOS";
        else if (userAgent.contains("Linux")) os = "Linux";
        else if (userAgent.contains("Android")) os = "Android";
        else if (userAgent.contains("iPhone") || userAgent.contains("iPad")) os = "iOS";

        return browser + " on " + os;
    }
}
