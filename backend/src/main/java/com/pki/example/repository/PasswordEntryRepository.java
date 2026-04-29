package com.pki.example.repository;

import com.pki.example.model.PasswordEntry;
import com.pki.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PasswordEntryRepository extends JpaRepository<PasswordEntry, Long> {
    List<PasswordEntry> findByOwner(User owner);
}
