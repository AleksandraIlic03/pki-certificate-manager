package com.pki.example.service;

import com.pki.example.dto.PasswordEntryRequest;
import com.pki.example.dto.PasswordEntryResponse;
import com.pki.example.dto.PasswordShareRequest;
import com.pki.example.dto.PasswordShareResponse;
import com.pki.example.model.PasswordEntry;
import com.pki.example.model.PasswordShare;
import com.pki.example.model.User;
import com.pki.example.repository.PasswordEntryRepository;
import com.pki.example.repository.PasswordShareRepository;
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
    private final PasswordShareRepository passwordShareRepository;
    private final UserRepository userRepository;

    @Transactional
    public PasswordEntryResponse save(String email, PasswordEntryRequest request) {
        User owner = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (request.getSiteName() == null || request.getSiteName().isBlank())
            throw new IllegalArgumentException("Site name is required");
        if (request.getUsername() == null || request.getUsername().isBlank())
            throw new IllegalArgumentException("Username is required");
        if (request.getEncryptedPassword() == null || request.getEncryptedPassword().isBlank())
            throw new IllegalArgumentException("Encrypted password is required");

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
        if (!entry.getOwner().getId().equals(owner.getId()))
            throw new IllegalArgumentException("Access denied");
        passwordEntryRepository.delete(entry);
    }

    @Transactional
    public void registerPublicKey(String email, String publicKeyPem) {
        if (publicKeyPem == null || publicKeyPem.isBlank())
            throw new IllegalArgumentException("Public key is required");
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        user.setPublicKeyPem(publicKeyPem.strip());
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public String getPublicKey(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (user.getPublicKeyPem() == null || user.getPublicKeyPem().isBlank())
            throw new IllegalArgumentException("User has no registered public key");
        return user.getPublicKeyPem();
    }

    @Transactional
    public void share(String senderEmail, Long entryId, PasswordShareRequest request) {
        User sender = userRepository.findByEmail(senderEmail)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        PasswordEntry entry = passwordEntryRepository.findById(entryId)
                .orElseThrow(() -> new IllegalArgumentException("Entry not found"));

        if (!entry.getOwner().getId().equals(sender.getId()))
            throw new IllegalArgumentException("Access denied — not your entry");

        User recipient = userRepository.findByEmail(request.getRecipientEmail())
                .orElseThrow(() -> new IllegalArgumentException("Recipient not found"));

        if (recipient.getId().equals(sender.getId()))
            throw new IllegalArgumentException("Cannot share with yourself");

        if (passwordShareRepository.existsByEntryIdAndRecipientId(entryId, recipient.getId()))
            throw new IllegalArgumentException("Already shared with this user");

        if (request.getEncryptedPassword() == null || request.getEncryptedPassword().isBlank())
            throw new IllegalArgumentException("Encrypted password is required");

        PasswordShare share = PasswordShare.builder()
                .entry(entry)
                .recipient(recipient)
                .sharedBy(sender)
                .encryptedPassword(request.getEncryptedPassword())
                .build();

        passwordShareRepository.save(share);
    }

    @Transactional(readOnly = true)
    public List<PasswordShareResponse> getSharedWithMe(String email) {
        User recipient = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return passwordShareRepository.findByRecipient(recipient)
                .stream()
                .map(s -> new PasswordShareResponse(
                        s.getId(),
                        s.getEntry().getId(),
                        s.getEntry().getSiteName(),
                        s.getEntry().getUsername(),
                        s.getEncryptedPassword(),
                        s.getSharedBy().getEmail(),
                        s.getCreatedAt()
                ))
                .collect(Collectors.toList());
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
