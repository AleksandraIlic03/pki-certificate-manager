package com.pki.example.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import javax.validation.constraints.Email;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Pattern;
import javax.validation.constraints.Size;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class IssueCertificateRequest {

    // X500Name fields
    @NotBlank(message = "Common name is required")
    @Size(max = 255, message = "Common name must not exceed 255 characters")
    private String commonName;

    @Size(max = 100, message = "Surname must not exceed 100 characters")
    private String surname;

    @Size(max = 100, message = "Given name must not exceed 100 characters")
    private String givenName;

    @Size(max = 255, message = "Organization must not exceed 255 characters")
    private String organization;

    @Size(max = 255, message = "Organizational unit must not exceed 255 characters")
    private String organizationalUnit;

    @Size(min = 2, max = 2, message = "Country must be a 2-letter ISO code")
    private String country;

    @Size(max = 100, message = "State must not exceed 100 characters")
    private String state;

    @Size(max = 100, message = "Locality must not exceed 100 characters")
    private String locality;

    @Size(max = 255, message = "Email must not exceed 255 characters")
    private String email;

    @Size(max = 100, message = "UID must not exceed 100 characters")
    private String uid;

    // Certificate metadata
    @NotBlank(message = "Certificate type is required")
    @Pattern(regexp = "ROOT|INTERMEDIATE|END_ENTITY", message = "Certificate type must be ROOT, INTERMEDIATE, or END_ENTITY")
    private String certificateType;

    @NotBlank(message = "Valid from date is required")
    @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}", message = "Valid from must be in YYYY-MM-DD format")
    private String validFrom;

    @NotBlank(message = "Valid to date is required")
    @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}", message = "Valid to must be in YYYY-MM-DD format")
    private String validTo;

    @Size(max = 100, message = "Issuer serial number must not exceed 100 characters")
    private String issuerSerialNumber;

    @Email(message = "Owner email must be valid")
    @Size(max = 255, message = "Owner email must not exceed 255 characters")
    private String ownerEmail;

    // Extensions
    private Boolean isCA;
    private Integer pathLengthConstraint;
    private List<String> keyUsages;
    private List<String> extendedKeyUsages;
    private List<String> subjectAlternativeNames;

    private Long templateId;
}
