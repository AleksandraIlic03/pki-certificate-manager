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

        String token = jwtService.generateToken("admin@pki.com", "ADMIN");
        System.out.println(">>> ADMIN TOKEN: " + token);
    }
}