package com.pki.example;

import com.pki.example.config.TlsCertBootstrap;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableAsync
@EnableScheduling
@SpringBootApplication
public class ExampleApplication {

    public static void main(String[] args) {
        // Generisi sertifikate pre nego sto Spring konfigurisu SSL
        TlsCertBootstrap.generateIfNeeded();
        SpringApplication.run(ExampleApplication.class, args);
    }

}
