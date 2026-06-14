package com.pki.example.dto;

import lombok.Getter;
import lombok.Setter;
import javax.validation.constraints.Min;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;

@Getter
@Setter
public class CsrUploadRequest {
    @NotBlank(message = "CSR PEM content is required")
    @Size(max = 8192, message = "CSR PEM content must not exceed 8192 characters")
    private String csrPem;

    @NotBlank(message = "CA serial number is required")
    @Size(max = 100, message = "CA serial number must not exceed 100 characters")
    private String caSerialNumber;

    @Min(value = 1, message = "Duration must be at least 1 day")
    private int durationDays;
}
