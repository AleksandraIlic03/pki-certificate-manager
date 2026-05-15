package com.pki.example.repository;

import com.pki.example.model.CsrRequest;
import com.pki.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CsrRequestRepository extends JpaRepository<CsrRequest, Long> {
    List<CsrRequest> findByOwner(User owner);
}
