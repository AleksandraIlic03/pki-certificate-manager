package com.pki.example.repository;

import com.pki.example.model.ActiveSession;
import com.pki.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface ActiveSessionRepository extends JpaRepository<ActiveSession, String> {

    List<ActiveSession> findByUserOrderByLastActivityDesc(User user);

    void deleteByExpiresAtBefore(LocalDateTime now);
}
