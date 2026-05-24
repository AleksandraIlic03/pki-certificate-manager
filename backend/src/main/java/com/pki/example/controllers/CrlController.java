package com.pki.example.controllers;

import com.pki.example.service.CrlService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/crl")
@RequiredArgsConstructor
public class CrlController {

    private final CrlService crlService;

    @GetMapping(value = "/{issuerSerial}", produces = "application/pkix-crl")
    public ResponseEntity<byte[]> getCrl(@PathVariable String issuerSerial) {
        try {
            byte[] crlDer = crlService.generateCrl(issuerSerial);
            return ResponseEntity.ok()
                    .contentType(MediaType.valueOf("application/pkix-crl"))
                    .header("Content-Disposition", "attachment; filename=\"crl.crl\"")
                    .body(crlDer);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }
}
