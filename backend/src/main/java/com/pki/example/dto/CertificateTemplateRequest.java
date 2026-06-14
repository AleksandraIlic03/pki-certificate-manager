package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;
import javax.validation.constraints.Min;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;
import java.util.List;

@Getter
@Setter
public class CertificateTemplateRequest {
    @NotBlank(message = "Template name is required")
    @Size(max = 255, message = "Template name must not exceed 255 characters")
    private String name;

    @NotBlank(message = "CA issuer serial number is required")
    @Size(max = 100, message = "CA issuer serial number must not exceed 100 characters")
    private String caIssuerSerialNumber;

    @Size(max = 512, message = "CN regex must not exceed 512 characters")
    private String cnRegex;

    @Size(max = 512, message = "SAN regex must not exceed 512 characters")
    private String sanRegex;

    @Min(value = 1, message = "Max TTL must be at least 1 day")
    private Integer maxTtlDays;

    private List<String> keyUsages;
    private List<String> extendedKeyUsages;
}
