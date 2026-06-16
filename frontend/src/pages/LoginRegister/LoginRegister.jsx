import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import './LoginRegister.css';
import { FaUser, FaLock, FaEnvelope, FaBuilding, FaShieldAlt } from "react-icons/fa";
import PasswordStrengthIndicator from '../../components/PasswordStrengthIndicator';

const LoginRegister = () => {
    const navigate = useNavigate();
    const [action, setAction] = useState('');

    const [loginData, setLoginData] = useState({ email: '', password: '' });
    const [loginErrors, setLoginErrors] = useState({});
    const [loginMessage, setLoginMessage] = useState('');
    const [loginLoading, setLoginLoading] = useState(false);
    const [loginCaptchaToken, setLoginCaptchaToken] = useState(null);

    // Stanje za 2FA korak
    const [twoFactorRequired, setTwoFactorRequired] = useState(false);
    const [tempToken, setTempToken] = useState(null);
    const [totpCode, setTotpCode] = useState('');
    const [totpError, setTotpError] = useState('');
    const [totpLoading, setTotpLoading] = useState(false);

    const captchaRef = useRef(null);

    const [registerData, setRegisterData] = useState({
        firstName: '', lastName: '', email: '', organization: '', password: '', confirmPassword: ''
    });
    const [registerErrors, setRegisterErrors] = useState({});
    const [registerMessage, setRegisterMessage] = useState('');
    const [registerLoading, setRegisterLoading] = useState(false);

    useEffect(() => {
        if (loginMessage) {
            const timer = setTimeout(() => setLoginMessage(''), 4000);
            return () => clearTimeout(timer);
        }
    }, [loginMessage]);

    useEffect(() => {
        if (registerMessage) {
            const timer = setTimeout(() => setRegisterMessage(''), 4000);
            return () => clearTimeout(timer);
        }
    }, [registerMessage]);

    const registerLink = () => setAction('active');
    const loginLink = () => setAction('');

    const validateLogin = () => {
        const newErrors = {};
        if (!loginData.email.trim()) {
            newErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginData.email)) {
            newErrors.email = 'Email is not valid';
        }
        if (!loginData.password) newErrors.password = 'Password is required';
        if (!loginCaptchaToken) newErrors.captcha = 'CAPTCHA is required';
        return newErrors;
    };

    const validateRegister = () => {
        const newErrors = {};
        if (!registerData.firstName.trim()) newErrors.firstName = 'First name is required';
        if (!registerData.lastName.trim()) newErrors.lastName = 'Last name is required';
        if (!registerData.email.trim()) {
            newErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerData.email)) {
            newErrors.email = 'Email is not valid';
        }
        if (!registerData.organization.trim()) newErrors.organization = 'Organization is required';
        if (!registerData.password) {
            newErrors.password = 'Password is required';
        } else if (registerData.password.length < 15 || registerData.password.length > 64) {
            newErrors.password = 'Password must be between 15 and 64 characters';
        }
        if (!registerData.confirmPassword) {
            newErrors.confirmPassword = 'Confirmation password is required';
        } else if (registerData.password !== registerData.confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
        }
        return newErrors;
    };

    const handleLoginChange = (e) => {
        const { name, value } = e.target;
        setLoginData(prev => ({ ...prev, [name]: value }));
    };

    const handleRegisterChange = (e) => {
        const { name, value } = e.target;
        setRegisterData(prev => ({ ...prev, [name]: value }));
    };

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        setLoginMessage('');
        setLoginErrors({});

        const newErrors = validateLogin();
        if (Object.keys(newErrors).length > 0) {
            setLoginErrors(newErrors);
            return;
        }

        setLoginLoading(true);

        try {
            const response = await fetch('https://localhost:8443/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: loginData.email,
                    password: loginData.password,
                    captchaToken: loginCaptchaToken
                })
            });

            const data = await response.json();

            if (response.ok) {
                if (data.requires2FA) {
                    // Korisnik ima 2FA â€” prikaÅ¾i TOTP unos
                    setTempToken(data.tempToken);
                    setTwoFactorRequired(true);
                    setLoginData({ email: '', password: '' });
                    setLoginCaptchaToken(null);
                } else {
                    localStorage.setItem('authToken', data.token);
                    localStorage.setItem('userEmail', data.email);
                    localStorage.setItem('userRole', data.role);
                    setLoginData({ email: '', password: '' });
                    setLoginCaptchaToken(null);
                    if (data.mustChangePassword) {
                        navigate('/change-password');
                    } else {
                        navigate('/2fa-setup');
                    }
                }
            } else {
                setLoginMessage(data.message || data.error || 'Error during login. Please try again.');
                if (captchaRef.current) captchaRef.current.reset();
                setLoginCaptchaToken(null);
            }
        } catch (error) {
            setLoginMessage('Error communicating with the server: ' + error.message);
            if (captchaRef.current) captchaRef.current.reset();
            setLoginCaptchaToken(null);
        } finally {
            setLoginLoading(false);
        }
    };

    const handleTotpSubmit = async (e) => {
        e.preventDefault();
        setTotpError('');

        if (!/^\d{6}$/.test(totpCode)) {
            setTotpError('Please enter exactly 6 digits.');
            return;
        }

        setTotpLoading(true);

        try {
            const response = await fetch('https://localhost:8443/api/auth/2fa/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tempToken, code: totpCode })
            });

            const data = await response.json();

            if (response.ok) {
                localStorage.setItem('authToken', data.token);
                localStorage.setItem('userEmail', data.email);
                localStorage.setItem('userRole', data.role);
                setTwoFactorRequired(false);
                setTempToken(null);
                setTotpCode('');
                setTimeout(() => navigate('/login-success'), 500);
            } else {
                setTotpError(data.message || data.error || 'Invalid code. Please try again.');
                setTotpCode('');
            }
        } catch (error) {
            setTotpError('Error communicating with the server: ' + error.message);
        } finally {
            setTotpLoading(false);
        }
    };

    const handleKeycloakLogin = async () => {
        const array = new Uint8Array(32);
        window.crypto.getRandomValues(array);
        const codeVerifier = btoa(String.fromCharCode(...array))
            .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

        const data = new TextEncoder().encode(codeVerifier);
        const digest = await window.crypto.subtle.digest('SHA-256', data);
        const codeChallenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
            .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

        sessionStorage.setItem('pkce_verifier', codeVerifier);

        const params = new URLSearchParams({
            client_id: 'pki-frontend',
            redirect_uri: 'https://localhost:3000/keycloak-callback',
            response_type: 'code',
            scope: 'openid email profile',
            code_challenge: codeChallenge,
            code_challenge_method: 'S256',
        });

        window.location.href = `https://localhost:9443/realms/bsep/protocol/openid-connect/auth?${params}`;
    };

    const handleCancelTotp = () => {
        setTwoFactorRequired(false);
        setTempToken(null);
        setTotpCode('');
        setTotpError('');
    };

    const handleRegisterSubmit = async (e) => {
        e.preventDefault();
        setRegisterMessage('');
        setRegisterErrors({});

        const newErrors = validateRegister();
        if (Object.keys(newErrors).length > 0) {
            setRegisterErrors(newErrors);
            return;
        }

        setRegisterLoading(true);

        try {
            const response = await fetch('https://localhost:8443/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    firstName: registerData.firstName,
                    lastName: registerData.lastName,
                    email: registerData.email,
                    organization: registerData.organization,
                    password: registerData.password,
                    confirmPassword: registerData.confirmPassword
                })
            });

            const data = await response.json();

            if (response.ok) {
                setRegisterMessage(data.error || 'Registration successful! Please check your email to activate your account.');
                setRegisterData({ firstName: '', lastName: '', email: '', organization: '', password: '', confirmPassword: '' });
            } else {
                setRegisterMessage(data.error || data.message || 'Error during registration. Please try again.');
            }
        } catch (error) {
            setRegisterMessage('Error communicating with the server: ' + error.message);
        } finally {
            setRegisterLoading(false);
        }
    };

    // â”€â”€ 2FA korak â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (twoFactorRequired) {
        return (
            <div className="wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <div className="form-box login" style={{ transform: 'none', position: 'static' }}>
                    <form onSubmit={handleTotpSubmit}>
                        <h1>Two-Factor Authentication</h1>
                        <p style={{ textAlign: 'center', marginBottom: '20px', color: '#aaa' }}>
                            Enter the 6-digit code from your authenticator app.
                        </p>

                        <div className="input-box">
                            <input
                                type="text"
                                inputMode="numeric"
                                pattern="\d{6}"
                                maxLength={6}
                                placeholder="000000"
                                value={totpCode}
                                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                                autoFocus
                                style={{ letterSpacing: '0.4em', textAlign: 'center', fontSize: '1.4rem' }}
                            />
                            <FaShieldAlt className="icon" />
                        </div>
                        {totpError && <p className="error-message">{totpError}</p>}

                        <button type="submit" disabled={totpLoading || totpCode.length !== 6}>
                            {totpLoading ? 'Verifying...' : 'Verify'}
                        </button>

                        <div className="register-link" style={{ marginTop: '12px' }}>
                            <p><a href="#" onClick={(e) => { e.preventDefault(); handleCancelTotp(); }}>Back to login</a></p>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <>
            {loginMessage && <p className={`message ${loginMessage.includes('Error') ? 'error' : 'success'}`}>{loginMessage}</p>}
            {registerMessage && <p className={`message ${registerMessage.includes('GreÅ¡ka') ? 'error' : 'success'}`}>{registerMessage}</p>}

            <div className={`wrapper ${action}`}>
                <div className='form-box login'>
                    <form onSubmit={handleLoginSubmit}>
                        <h1>Login</h1>

                        <div className='input-box'>
                            <input
                                type="email"
                                name="email"
                                placeholder='Email'
                                value={loginData.email}
                                onChange={handleLoginChange}
                                required
                                maxLength={255}
                            />
                            <FaEnvelope className='icon' />
                        </div>
                        {loginErrors.email && <p className='error-message'>{loginErrors.email}</p>}

                        <div className='input-box'>
                            <input
                                type="password"
                                name="password"
                                placeholder='Password'
                                value={loginData.password}
                                onChange={handleLoginChange}
                                required
                                maxLength={64}
                            />
                            <FaLock className='icon' />
                        </div>
                        {loginErrors.password && <p className='error-message'>{loginErrors.password}</p>}

                        <div className='captcha-box'>
                            <ReCAPTCHA
                                ref={captchaRef}
                                sitekey={process.env.REACT_APP_RECAPTCHA_SITE_KEY}
                                onChange={(token) => setLoginCaptchaToken(token)}
                            />
                        </div>
                        {loginErrors.captcha && <p className='error-message'>{loginErrors.captcha}</p>}

                        <div className="register-link">
                            <p><a href="/forgot-password">Forgot Password?</a></p>
                        </div>

                        <button type="submit" disabled={loginLoading || !loginCaptchaToken}>
                            {loginLoading ? 'Loading...' : 'Login'}
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', margin: '12px 0', gap: '8px' }}>
                            <hr style={{ flex: 1, borderColor: '#444' }} />
                            <span style={{ color: '#aaa', fontSize: '0.85rem' }}>or</span>
                            <hr style={{ flex: 1, borderColor: '#444' }} />
                        </div>

                        <button type="button" onClick={handleKeycloakLogin} style={{ background: '#0066cc' }}>
                            Login with Keycloak
                        </button>

                        <div className="register-link">
                            <p>Don't have an account? <a href="#" onClick={(e) => { e.preventDefault(); registerLink(); }}>Register</a></p>
                        </div>
                    </form>
                </div>

                <div className='form-box register'>
                    <form onSubmit={handleRegisterSubmit}>
                        <h1>Registration</h1>

                        <div className='input-box'>
                            <input type="text" name="firstName" placeholder='FirstName' value={registerData.firstName} onChange={handleRegisterChange} required maxLength={100} />
                            <FaUser className='icon' />
                        </div>
                        {registerErrors.firstName && <p className='error-message'>{registerErrors.firstName}</p>}

                        <div className='input-box'>
                            <input type="text" name="lastName" placeholder='LastName' value={registerData.lastName} onChange={handleRegisterChange} required maxLength={100} />
                            <FaUser className='icon' />
                        </div>
                        {registerErrors.lastName && <p className='error-message'>{registerErrors.lastName}</p>}

                        <div className='input-box'>
                            <input type="email" name="email" placeholder='Email' value={registerData.email} onChange={handleRegisterChange} required maxLength={255} />
                            <FaEnvelope className='icon' />
                        </div>
                        {registerErrors.email && <p className='error-message'>{registerErrors.email}</p>}

                        <div className='input-box'>
                            <input type="text" name="organization" placeholder='Organization' value={registerData.organization} onChange={handleRegisterChange} required maxLength={255} />
                            <FaBuilding className='icon' />
                        </div>
                        {registerErrors.organization && <p className='error-message'>{registerErrors.organization}</p>}

                        <div className='input-box'>
                            <input type="password" name="password" placeholder='Password' value={registerData.password} onChange={handleRegisterChange} required maxLength={64} />
                            <FaLock className='icon' />
                        </div>
                        <PasswordStrengthIndicator password={registerData.password} />
                        {registerErrors.password && <p className='error-message'>{registerErrors.password}</p>}

                        <div className='input-box'>
                            <input type="password" name="confirmPassword" placeholder='Confirm Password' value={registerData.confirmPassword} onChange={handleRegisterChange} required maxLength={64} />
                            <FaLock className='icon' />
                        </div>
                        {registerErrors.confirmPassword && <p className='error-message'>{registerErrors.confirmPassword}</p>}

                        <button type="submit" disabled={registerLoading}>
                            {registerLoading ? 'Loading...' : 'Register'}
                        </button>

                        <div className="register-link">
                            <p>Already have an account? <a href="#" onClick={(e) => { e.preventDefault(); loginLink(); }}>Login</a></p>
                        </div>
                    </form>
                </div>
            </div>
        </>
    );
};

export default LoginRegister;
