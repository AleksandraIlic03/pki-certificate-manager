package com.pki.example.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import javax.mail.internet.MimeMessage;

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

    @Async
    public void sendCaUserWelcomeEmail(String toEmail, String tempPassword) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(toEmail);
        message.setSubject("Dobrodošli u PKI sistem — CA nalog");
        message.setText(
                "Pozdrav,\n\n" +
                        "Administrator je kreirao CA nalog za Vas u PKI sistemu.\n\n" +
                        "Vaši podaci za pristup:\n" +
                        "  Email: " + toEmail + "\n" +
                        "  Privremena lozinka: " + tempPassword + "\n\n" +
                        "Pri prvoj prijavi bićete obavezni da promenite lozinku.\n\n" +
                        "Srdačan pozdrav,\nPKI tim"
        );
        mailSender.send(message);
    }

    @Async
    public void sendCertificateEmail(String toEmail, String commonName,
                                     byte[] pkcs12Bytes, String pkcs12Password) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setTo(toEmail);
            helper.setSubject("Vaš sertifikat — PKI sistem");
            helper.setText(
                    "Pozdrav,\n\n" +
                    "Izdat vam je digitalni sertifikat: " + commonName + "\n\n" +
                    "U prilogu se nalazi PKCS12 fajl (.p12) koji sadrži vaš privatni ključ i sertifikat.\n" +
                    "Lozinka za otvaranje fajla: " + pkcs12Password + "\n\n" +
                    "Čuvajte ovu lozinku na bezbednom mestu — bez nje ne možete pristupiti privatnom ključu.\n\n" +
                    "---\n" +
                    "KAKO KORISTITI SERTIFIKAT\n\n" +
                    "1. Izvlačenje privatnog ključa (OpenSSL):\n" +
                    "   openssl pkcs12 -in prilog.p12 -nocerts -nodes -out private.key\n\n" +
                    "2. Izvlačenje sertifikata:\n" +
                    "   openssl pkcs12 -in prilog.p12 -clcerts -nokeys -out cert.pem\n\n" +
                    "   Kada vas pita 'Enter Import Password' unesite lozinku navedenu iznad.\n\n" +
                    "   Fajlovi 'private.key' i 'cert.pem' biće kreirani u direktorijumu\n" +
                    "   iz kojeg ste pokrenuli komandu.\n\n" +
                    "---\n\n" +
                    "Srdačan pozdrav,\nPKI tim"
            );

            helper.addAttachment(
                    "certificate-" + commonName.replaceAll("\\s+", "-") + ".p12",
                    new org.springframework.core.io.ByteArrayResource(pkcs12Bytes),
                    "application/x-pkcs12"
            );

            mailSender.send(message);
        } catch (Exception e) {
            throw new RuntimeException("Failed to send certificate email to " + toEmail, e);
        }
    }

}
