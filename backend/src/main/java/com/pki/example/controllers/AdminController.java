package com.pki.example.controllers;

import com.pki.example.dto.CreateCaUserRequest;
import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import javax.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @PostMapping("/create-ca-user")
    public ResponseEntity<?> createCaUser(Authentication authentication,
                                          @Valid @RequestBody CreateCaUserRequest request) {
        try {
            User caller = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new SecurityException("User not found"));
            if (caller.getRole() != Role.ADMIN) {
                return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
            }

            if (userRepository.existsByEmail(request.getEmail().toLowerCase())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Email je već zauzet."));
            }

            User caUser = User.builder()
                    .email(request.getEmail().toLowerCase().strip())
                    .password(passwordEncoder.encode(request.getPassword()))
                    .firstName(request.getFirstName().strip())
                    .lastName(request.getLastName().strip())
                    .organization(request.getOrganization().strip())
                    .role(Role.CA_USER)
                    .active(true)
                    .build();

            userRepository.save(caUser);
            return ResponseEntity.ok(Map.of("message", "CA korisnik uspešno kreiran."));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/ca-users")
    public ResponseEntity<?> getCaUsers(Authentication authentication) {
        try {
            User caller = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new SecurityException("User not found"));
            if (caller.getRole() != Role.ADMIN) {
                return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
            }

            List<Map<String, Object>> caUsers = userRepository.findAll().stream()
                    .filter(u -> u.getRole() == Role.CA_USER)
                    .map(u -> Map.<String, Object>of(
                            "email", u.getEmail(),
                            "firstName", u.getFirstName(),
                            "lastName", u.getLastName(),
                            "organization", u.getOrganization(),
                            "active", u.isActive()
                    ))
                    .collect(Collectors.toList());

            return ResponseEntity.ok(caUsers);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}