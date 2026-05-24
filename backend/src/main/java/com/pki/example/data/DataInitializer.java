package com.pki.example.data;

import com.pki.example.model.Role;
import com.pki.example.model.User;
import com.pki.example.repository.UserRepository;
import com.pki.example.service.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Override
    public void run(String... args) {
        if (userRepository.findByEmail("admin@pki.com").isEmpty()) {
            User admin = User.builder()
                    .firstName("Admin")
                    .lastName("Admin")
                    .email("admin@pki.com")
                    .password(passwordEncoder.encode("Admin123!"))
                    .organization("PKI System")
                    .role(Role.ADMIN)
                    .active(true)
                    .build();
            userRepository.save(admin);
        }

        if (userRepository.findByEmail("ca@pki.com").isEmpty()) {
            User caUser = User.builder()
                    .firstName("CA")
                    .lastName("User")
                    .email("ca@pki.com")
                    .password(passwordEncoder.encode("Ca123!"))
                    .organization("PKI System")
                    .role(Role.CA_USER)
                    .active(true)
                    .build();
            userRepository.save(caUser);
        }

        if (userRepository.findByEmail("ca2@pki.com").isEmpty()) {
            User caUser2 = User.builder()
                    .firstName("CA2")
                    .lastName("User")
                    .email("ca2@pki.com")
                    .password(passwordEncoder.encode("Ca123!"))
                    .organization("ftn")
                    .role(Role.CA_USER)
                    .active(true)
                    .build();
            userRepository.save(caUser2);
        }

        if (userRepository.findByEmail("user2@pki.com").isEmpty()) {
            User caUser2 = User.builder()
                    .firstName("User")
                    .lastName("User")
                    .email("user2@pki.com")
                    .password(passwordEncoder.encode("User123!"))
                    .organization("ftn")
                    .role(Role.USER)
                    .active(true)
                    .build();
            userRepository.save(caUser2);
        }


        String token = jwtService.generateToken("admin@pki.com", "ADMIN");
        System.out.println(">>> ADMIN TOKEN: " + token);
        String caToken = jwtService.generateToken("ca@pki.com", "CA_USER");
        System.out.println(">>> CA_USER TOKEN: " + caToken);
    }
}