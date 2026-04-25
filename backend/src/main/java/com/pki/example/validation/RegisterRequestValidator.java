package com.pki.example.validation;

import com.pki.example.dto.RegisterRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class RegisterRequestValidator {

    private final PasswordValidator passwordValidator;

    // RFC 5322 email regex
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}$");

    public List<String> validate(RegisterRequest req) {
        List<String> errors = new ArrayList<>();

        // Email
        if (isBlank(req.getEmail())) {
            errors.add("Email is required.");
        } else if (!EMAIL_PATTERN.matcher(req.getEmail().strip()).matches()) {
            errors.add("Email isn't valid.");
        }

        if (isBlank(req.getFirstName())) {
            errors.add("Username is required.");
        }

        if (isBlank(req.getLastName())) {
            errors.add("Lastname is required.");
        }

        if (isBlank(req.getOrganization())) {
            errors.add("Organization is required.");
        }

        errors.addAll(passwordValidator.validate(req.getPassword(), req.getConfirmPassword(), false));

        return errors;
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
