package com.pki.example.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.security.Key;
import java.util.Base64;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @Value("${app.jwt.expiration-ms}")
    private long jwtExpirationMs;

    // pravimo signing key
    private Key getSigningKey() {
        byte[] keyBytes = Base64.getDecoder().decode(jwtSecret);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    // generise JWT token sa emailom, rolom i jedinstvenim jti identifikatorom sesije
    public String generateToken(String email, String role) {
        return Jwts.builder()
                .setSubject(email)
                .setId(UUID.randomUUID().toString())
                .claim("role", role)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + jwtExpirationMs))
                .signWith(getSigningKey(), SignatureAlgorithm.HS256)
                .compact();
    }

    public String extractJti(String token) {
        return extractClaims(token).getId();
    }

    // generise kratkotrajan token (5 min) koji signalizira da korisnik mora da unese TOTP kod
    public String generateTempToken(String email) {
        return Jwts.builder()
                .setSubject(email)
                .claim("2fa_pending", true)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 5 * 60 * 1000L))
                .signWith(getSigningKey(), SignatureAlgorithm.HS256)
                .compact();
    }

    // proverava da li je token privremeni (2FA pending) — takav token ne sme da otvori zaštićene rute
    public boolean isTempToken(String token) {
        try {
            Boolean pending = extractClaims(token).get("2fa_pending", Boolean.class);
            return Boolean.TRUE.equals(pending);
        } catch (Exception e) {
            return false;
        }
    }

    // verifikujemo token i izvlačimo podatke iz njega
    public Claims extractClaims(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .build()
                .parseClaimsJws(token)
                .getBody(); // izvlačimo podatke iz tokena - email i rolu
    }

    public String extractEmail(String token) {
        return extractClaims(token).getSubject();
    }

    // provera da li je token validan (nije istekao i potpis je ispravan)
    public boolean isTokenValid(String token) {
        try {
            extractClaims(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
