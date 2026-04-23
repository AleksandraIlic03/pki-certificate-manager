package com.pki.example.repository;

import com.pki.example.model.ActivationToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;

public interface ActivationTokenRepository extends JpaRepository<ActivationToken, Long> {

        ActivationToken findByToken(String token);

        // obrisi sve token-e koji su istekli
        @Modifying
        @Query("DELETE FROM ActivationToken t WHERE t.expiresAt < :now")
        void deleteAllExpiredBefore(LocalDateTime now);
}
