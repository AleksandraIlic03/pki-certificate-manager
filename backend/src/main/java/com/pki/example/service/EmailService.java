package com.pki.example.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.base-url}")
    private String baseUrl;

    @Async
    public void sendActivationEmail(String toEmail, String rawToken) {
        String activationLink = baseUrl + "/activate?token=" + rawToken;

        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setSubject("Aktivacija naloga — PKI sistem");
        message.setText(
                "Pozdrav,\n\n" +
                        "Dobrodošli u PKI sistem.\n\n" +
                        "Za aktivaciju naloga kliknite na sledeći link:\n" +
                        activationLink + "\n\n" +
                        "Link važi 24 sata.\n\n" +
                        "Ako niste vi kreirali nalog, slobodno ignorišite ovu poruku.\n\n" +
                        "Srdačan pozdrav,\nPKI tim"
        );

        mailSender.send(message);
    }

    @Async
    public void sendPasswordResetEmail(String toEmail, String rawToken) {
        String resetLink = baseUrl + "/reset-password?token=" + rawToken;

        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setSubject("Oporavak lozinke — PKI sistem");
        message.setText(
                "Pozdrav,\n\n" +
                        "Primili smo zahtev za promenu lozinke.\n\n" +
                        "Za postavljanje nove lozinke kliknite na sledeći link:\n" +
                        resetLink + "\n\n" +
                        "Link važi 24 sata i može se iskoristiti samo jednom.\n\n" +
                        "Ako niste vi zatražili promenu lozinke, ignorišite ovu poruku.\n\n" +
                        "Srdačan pozdrav,\nPKI tim"
        );

        mailSender.send(message);
    }

}
