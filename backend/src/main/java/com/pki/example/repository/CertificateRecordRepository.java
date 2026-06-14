package com.pki.example.repository;

import com.pki.example.model.CertificateRecord;
import com.pki.example.model.CertificateType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CertificateRecordRepository extends JpaRepository<CertificateRecord, Long> {
    Optional<CertificateRecord> findBySerialNumber(String serialNumber);

    List<CertificateRecord> findByOwnerId(Long ownerId);

    List<CertificateRecord> findByCertificateType(CertificateType type);

    List<CertificateRecord> findByRevokedFalse();

    boolean existsBySerialNumber(String serialNumber);

    List<CertificateRecord> findByIssuerId(Long issuerId);

    List<CertificateRecord> findByIssuerAndRevokedTrue(CertificateRecord issuer);

    @Query("SELECT c FROM CertificateRecord c WHERE c.issuer.id = :issuerId AND c.revoked = true")
    List<CertificateRecord> findRevokedByIssuerId(@Param("issuerId") Long issuerId);
}
