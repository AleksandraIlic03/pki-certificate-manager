package com.pki.example.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import javax.servlet.http.HttpServletRequest;

/**
 * Centralized security audit logger.
 *
 * Every entry contains enough context for non-repudiation:
 *   EVENT | actor=<email|ANONYMOUS> | ip=<client IP> | outcome=<SUCCESS|FAILURE> | detail=<free text>
 *
 * Entries are routed to the "SECURITY_AUDIT" logger which writes to
 * logs/security-audit.log (see logback-spring.xml).
 */
@Service
public class AuditLogService {

    private static final Logger audit = LoggerFactory.getLogger("SECURITY_AUDIT");

    // ── Authentication events ──────────────────────────────────────────────────

    public void logLoginSuccess(String email) {
        audit.info("EVENT=LOGIN_SUCCESS | actor={} | ip={} | outcome=SUCCESS", email, ip());
    }

    public void logLoginFailure(String email, String reason) {
        audit.warn("EVENT=LOGIN_FAILURE | actor={} | ip={} | outcome=FAILURE | detail={}", email, ip(), reason);
    }

    public void log2faLoginSuccess(String email) {
        audit.info("EVENT=2FA_LOGIN_SUCCESS | actor={} | ip={} | outcome=SUCCESS", email, ip());
    }

    public void log2faLoginFailure(String email, String reason) {
        audit.warn("EVENT=2FA_LOGIN_FAILURE | actor={} | ip={} | outcome=FAILURE | detail={}", email, ip(), reason);
    }

    public void log2faSetup(String email, String event) {
        audit.info("EVENT=2FA_{} | actor={} | ip={} | outcome=SUCCESS", event, email, ip());
    }

    // ── Account lifecycle ──────────────────────────────────────────────────────

    public void logRegistration(String email) {
        audit.info("EVENT=REGISTER | actor={} | ip={} | outcome=SUCCESS", email, ip());
    }

    public void logAccountActivation(String email) {
        audit.info("EVENT=ACCOUNT_ACTIVATED | actor={} | ip={} | outcome=SUCCESS", email, ip());
    }

    public void logPasswordResetRequest(String email) {
        audit.info("EVENT=PASSWORD_RESET_REQUEST | actor={} | ip={} | outcome=SUCCESS", email, ip());
    }

    public void logPasswordResetComplete(String email) {
        audit.info("EVENT=PASSWORD_RESET_COMPLETE | actor={} | ip={} | outcome=SUCCESS", email, ip());
    }

    // ── Certificate lifecycle events ───────────────────────────────────────────

    public void logCertificateIssued(String actor, String serialNumber, String subject, String type) {
        audit.info("EVENT=CERT_ISSUED | actor={} | ip={} | outcome=SUCCESS | serial={} | subject={} | type={}", actor, ip(), serialNumber, subject, type);
    }

    public void logCertificateIssueFailed(String actor, String reason) {
        audit.warn("EVENT=CERT_ISSUE_FAILED | actor={} | ip={} | outcome=FAILURE | detail={}", actor, ip(), reason);
    }

    public void logCertificateRevoked(String actor, String serialNumber, String reason) {
        audit.warn("EVENT=CERT_REVOKED | actor={} | ip={} | outcome=SUCCESS | serial={} | reason={}", actor, ip(), serialNumber, reason);
    }

    public void logCertificateRevokeFailed(String actor, String serialNumber, String reason) {
        audit.warn("EVENT=CERT_REVOKE_FAILED | actor={} | ip={} | outcome=FAILURE | serial={} | detail={}", actor, ip(), serialNumber, reason);
    }

    public void logRootCertificateCreated(String actor, String serialNumber) {
        audit.info("EVENT=ROOT_CERT_CREATED | actor={} | ip={} | outcome=SUCCESS | serial={}", actor, ip(), serialNumber);
    }

    public void logCertificateDownloaded(String actor, String serialNumber) {
        audit.info("EVENT=CERT_DOWNLOADED | actor={} | ip={} | outcome=SUCCESS | serial={}", actor, ip(), serialNumber);
    }

    // ── CSR events ─────────────────────────────────────────────────────────────

    public void logCsrUploaded(String actor, Long csrId, String commonName) {
        audit.info("EVENT=CSR_UPLOADED | actor={} | ip={} | outcome=SUCCESS | csrId={} | cn={}", actor, ip(), csrId, commonName);
    }

    public void logCsrApproved(String actor, Long csrId) {
        audit.info("EVENT=CSR_APPROVED | actor={} | ip={} | outcome=SUCCESS | csrId={}", actor, ip(), csrId);
    }

    public void logCsrRejected(String actor, Long csrId, String reason) {
        audit.warn("EVENT=CSR_REJECTED | actor={} | ip={} | outcome=SUCCESS | csrId={} | reason={}", actor, ip(), csrId, reason);
    }

    // ── Access control events ──────────────────────────────────────────────────

    public void logUnauthorizedAccess(String ip, String path, String reason) {
        audit.warn("EVENT=UNAUTHORIZED_ACCESS | actor=ANONYMOUS | ip={} | path={} | outcome=FAILURE | detail={}", ip, path, reason);
    }

    public void logAccessDenied(String actor, String ip, String path) {
        audit.warn("EVENT=ACCESS_DENIED | actor={} | ip={} | path={} | outcome=FAILURE", actor, ip, path);
    }

    public void logInvalidToken(String ip, String path) {
        audit.warn("EVENT=INVALID_TOKEN | actor=ANONYMOUS | ip={} | path={} | outcome=FAILURE", ip, path);
    }

    // ── Helper ────────────────────────────────────────────────────────────────

    private String ip() {
        try {
            ServletRequestAttributes attrs =
                    (ServletRequestAttributes) RequestContextHolder.currentRequestAttributes();
            HttpServletRequest req = attrs.getRequest();
            String xff = req.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                return xff.split(",")[0].trim();
            }
            return req.getRemoteAddr();
        } catch (Exception e) {
            return "unknown";
        }
    }
}