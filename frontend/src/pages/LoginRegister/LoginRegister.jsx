import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import './LoginRegister.css';
import { FaUser, FaLock, FaEnvelope, FaBuilding } from "react-icons/fa";
import PasswordStrengthIndicator from '../../components/PasswordStrengthIndicator';

const LoginRegister = () => {
    const navigate = useNavigate();
    const [action, setAction] = useState('');

    // Login state
    const [loginData, setLoginData] = useState({
        email: '',
        password: ''
    });
    const [loginErrors, setLoginErrors] = useState({});
    const [loginMessage, setLoginMessage] = useState('');
    const [loginLoading, setLoginLoading] = useState(false);
    const [loginCaptchaToken, setLoginCaptchaToken] = useState(null);

    // CAPTCHA ref
    const captchaRef = useRef(null);

    // Register state
    const [registerData, setRegisterData] = useState({
        firstName: '',
        lastName: '',
        email: '',
        organization: '',
        password: '',
        confirmPassword: ''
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

    // Toggle between login and register
    const registerLink = () => {
        setAction('active');
    };

    const loginLink = () => {
        setAction('');
    };

    // Login validation
    const validateLogin = () => {
        const newErrors = {};

        if (!loginData.email.trim()) {
            newErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginData.email)) {
            newErrors.email = 'Email is not valid';
        }

        if (!loginData.password) {
            newErrors.password = 'Password is required';
        }

        if (!loginCaptchaToken) {
            newErrors.captcha = 'CAPTCHA is required';
        }

        return newErrors;
    };

    const validateRegister = () => {
        const newErrors = {};

        if (!registerData.firstName.trim()) {
            newErrors.firstName = 'First name is required';
        }

        if (!registerData.lastName.trim()) {
            newErrors.lastName = 'Last name is required';
        }

        if (!registerData.email.trim()) {
            newErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerData.email)) {
            newErrors.email = 'Email is not valid';
        }

        if (!registerData.organization.trim()) {
            newErrors.organization = 'Organization is required';
        }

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
        setLoginData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleRegisterChange = (e) => {
        const { name, value } = e.target;
        setRegisterData(prev => ({
            ...prev,
            [name]: value
        }));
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
            const response = await fetch('http://localhost:8083/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: loginData.email,
                    password: loginData.password,
                    captchaToken: loginCaptchaToken
                })
            });

            const data = await response.json();

            if (response.ok) {
                setLoginMessage('Login successful!');
                localStorage.setItem('authToken', data.token);
                localStorage.setItem('userEmail', data.email);
                localStorage.setItem('userRole', data.role);

                setLoginData({
                    email: '',
                    password: ''
                });
                setLoginCaptchaToken(null);

                setTimeout(() => {
                    navigate('/login-success');
                }, 1500);
            } else {
                console.error('Login error:', data);
                setLoginMessage(data.message || data.error || 'Error during login. Please try again.');
                // Reset CAPTCHA on error
                if (captchaRef.current) {
                    captchaRef.current.reset();
                }
                setLoginCaptchaToken(null);
            }
        } catch (error) {
            setLoginMessage('Error communicating with the server: ' + error.message);
            // Reset CAPTCHA on error
            if (captchaRef.current) {
                captchaRef.current.reset();
            }
            setLoginCaptchaToken(null);
        } finally {
            setLoginLoading(false);
        }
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
            const response = await fetch('http://localhost:8083/api/auth/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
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
                setRegisterData({
                    firstName: '',
                    lastName: '',
                    email: '',
                    organization: '',
                    password: '',
                    confirmPassword: ''
                });
            } else {
                setRegisterMessage(data.error  || data.message || 'Error during registration. Please try again.');
            }
        } catch (error) {
            setRegisterMessage('Error communicating with the server: ' + error.message);
        } finally {
            setRegisterLoading(false);
        }
    };

    return (
        <>
            {loginMessage && <p className={`message ${loginMessage.includes('Error') ? 'error' : 'success'}`}>{loginMessage}</p>}
            {registerMessage && <p className={`message ${registerMessage.includes('Greška') ? 'error' : 'success'}`}>{registerMessage}</p>}
            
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

                    <button type="submit" disabled={loginLoading || !loginCaptchaToken}>
                        {loginLoading ? 'Loading...' : 'Login'}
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
                        <input 
                            type="text"
                            name="firstName"
                            placeholder='FirstName' 
                            value={registerData.firstName}
                            onChange={handleRegisterChange}
                            required 
                        />
                        <FaUser className='icon' />
                    </div>
                    {registerErrors.firstName && <p className='error-message'>{registerErrors.firstName}</p>}

                    <div className='input-box'>
                        <input 
                            type="text"
                            name="lastName"
                            placeholder='LastName' 
                            value={registerData.lastName}
                            onChange={handleRegisterChange}
                            required 
                        />
                        <FaUser className='icon' />
                    </div>
                    {registerErrors.lastName && <p className='error-message'>{registerErrors.lastName}</p>}

                    <div className='input-box'>
                        <input 
                            type="email"
                            name="email"
                            placeholder='Email' 
                            value={registerData.email}
                            onChange={handleRegisterChange}
                            required 
                        />
                        <FaEnvelope className='icon' />
                    </div>
                    {registerErrors.email && <p className='error-message'>{registerErrors.email}</p>}

                    <div className='input-box'>
                        <input 
                            type="text"
                            name="organization"
                            placeholder='Organization' 
                            value={registerData.organization}
                            onChange={handleRegisterChange}
                            required 
                        />
                        <FaBuilding className='icon' />
                    </div>
                    {registerErrors.organization && <p className='error-message'>{registerErrors.organization}</p>}

                    <div className='input-box'>
                        <input 
                            type="password"
                            name="password"
                            placeholder='Password' 
                            value={registerData.password}
                            onChange={handleRegisterChange}
                            required 
                        />
                        <FaLock className='icon' />
                    </div>
                    <PasswordStrengthIndicator password={registerData.password} />
                    {registerErrors.password && <p className='error-message'>{registerErrors.password}</p>}

                    <div className='input-box'>
                        <input 
                            type="password"
                            name="confirmPassword"
                            placeholder='Confirm Password' 
                            value={registerData.confirmPassword}
                            onChange={handleRegisterChange}
                            required 
                        />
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