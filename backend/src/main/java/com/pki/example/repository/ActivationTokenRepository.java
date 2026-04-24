package com.pki.example.repository;

import com.pki.example.model.ActivationToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Optional;

public interface ActivationTokenRepository extends JpaRepository<ActivationToken, Long> {

        Optional<ActivationToken> findByTokenHash(String tokenHash);

        // obrisi sve token-e koji su istekli
        @Modifying
        @Query("DELETE FROM ActivationToken t WHERE t.expiresAt < :now")
        void deleteAllExpiredBefore(LocalDateTime now);
}
