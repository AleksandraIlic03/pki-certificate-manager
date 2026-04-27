package com.pki.example.service;

import com.pki.example.dto.PasswordEntryRequest;
import com.pki.example.dto.PasswordEntryResponse;
import com.pki.example.model.PasswordEntry;
import com.pki.example.model.User;
import com.pki.example.repository.PasswordEntryRepository;
import com.pki.example.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PasswordManagerService {

    private final PasswordEntryRepository passwordEntryRepository;
    private final UserRepository userRepository;

    @Transactional
    public PasswordEntryResponse save(String email, PasswordEntryRequest request) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (request.getSiteName() == null || request.getSiteName().isBlank()) {
            throw new IllegalArgumentException("Site name is required");
        }
        if (request.getUsername() == null || request.getUsername().isBlank()) {
            throw new IllegalArgumentException("Username is required");
        }
        if (request.getEncryptedPassword() == null || request.getEncryptedPassword().isBlank()) {
            throw new IllegalArgumentException("Encrypted password is required");
        }

        PasswordEntry entry = PasswordEntry.builder()
                .siteName(request.getSiteName().strip())
                .username(request.getUsername().strip())
                .encryptedPassword(request.getEncryptedPassword())
                .owner(owner)
                .build();

        return toResponse(passwordEntryRepository.save(entry));
    }

    @Transactional(readOnly = true)
    public List<PasswordEntryResponse> getAllForUser(String email) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return passwordEntryRepository.findByOwner(owner)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public void delete(String email, Long id) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        PasswordEntry entry = passwordEntryRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Entry not found"));
        if (!entry.getOwner().getId().equals(owner.getId())) {
            throw new IllegalArgumentException("Access denied");
        }
        passwordEntryRepository.delete(entry);
    }

    private PasswordEntryResponse toResponse(PasswordEntry entry) {
        return new PasswordEntryResponse(
                entry.getId(),
                entry.getSiteName(),
                entry.getUsername(),
                entry.getEncryptedPassword(),
                entry.getCreatedAt()
        );
    }
}
