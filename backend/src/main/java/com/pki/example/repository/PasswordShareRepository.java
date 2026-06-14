package com.pki.example.repository;

import com.pki.example.model.PasswordShare;
import com.pki.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PasswordShareRepository extends JpaRepository<PasswordShare, Long> {
    List<PasswordShare> findByRecipient(User recipient);
    boolean existsByEntryIdAndRecipientId(Long entryId, Long recipientId);
}
