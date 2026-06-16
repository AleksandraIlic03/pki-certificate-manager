package com.pki.example.repository;

import com.pki.example.model.ActiveSession;
import com.pki.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface ActiveSessionRepository extends JpaRepository<ActiveSession, String> {

    List<ActiveSession> findByUserOrderByLastActivityDesc(User user);

    @Modifying
    @Query("DELETE FROM ActiveSession s WHERE s.expiresAt < :now")
    void deleteExpired(@Param("now") LocalDateTime now);
}
