# PKI Certificate Manager

A web application for managing a public key infrastructure: issuing, storing, distributing
and revoking digital certificates, with a strong focus on application security.

## Features

- **Certificates**: issuing, certificate templates, CSR upload and approval, revocation (CRL)
- **Roles**: administrators, CA users and regular users
- **Security**: two-factor authentication (TOTP), email activation, password reset,
  overview of active sessions, reCAPTCHA and HTTPS
- **Single sign-on**: login with Keycloak
- **Password manager**: passwords encrypted with the user's public key and shared between users

## Tech stack

| Part | Technologies |
|---|---|
| Backend | Java, Spring Boot, Spring Security, JPA, PostgreSQL, Bouncy Castle, JWT |
| Frontend | React 19, React Router |

## Running locally

Backend: create `backend/src/main/resources/application.properties` with your own database,
mail and security settings (it is not part of the repository), then:

```
cd backend
sh mvnw spring-boot:run
```

Frontend:

```
cd frontend
npm install
npm start
```

Private keys and keystores are not included in this repository.

## About

Team project for a university course on e-business security at the Faculty of Technical
Sciences, University of Novi Sad.
