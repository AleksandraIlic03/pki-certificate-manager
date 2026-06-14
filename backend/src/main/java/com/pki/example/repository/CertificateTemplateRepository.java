package com.pki.example.repository;

import com.pki.example.model.CertificateTemplate;
import com.pki.example.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CertificateTemplateRepository extends JpaRepository<CertificateTemplate, Long> {
    List<CertificateTemplate> findByOwner(User owner);
    List<CertificateTemplate> findByCaIssuerSerialNumber(String caIssuerSerialNumber);
}
