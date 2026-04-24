import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';

export default function LoginForm() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const [captchaToken, setCaptchaToken] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.email.trim()) {
      newErrors.email = 'Email je obavezan';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Email nije validan';
    }

    if (!formData.password) {
      newErrors.password = 'Lozinka je obavezna';
    }

    if (!captchaToken) {
      newErrors.captcha = 'CAPTCHA je obavezna';
    }

    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCaptchaChange = (token) => {
    setCaptchaToken(token);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setErrors({});

    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://localhost:8083/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          captchaToken: captchaToken
        })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('Uspešna prijava!');
        // Store the token in localStorage or session
        localStorage.setItem('authToken', data.token);
        localStorage.setItem('userEmail', data.email);
        localStorage.setItem('userRole', data.role);
        
        // Reset form
        setFormData({
          email: '',
          password: ''
        });
        setCaptchaToken(null);

        // Prebaci na stranicu uspešne prijave
        setTimeout(() => {
          navigate('/login-success');
        }, 1500);
      } else {
        setMessage(data.message || 'Greška pri prijavi. Pokušajte ponovo.');
      }
    } catch (error) {
      setMessage('Greška pri komunikaciji sa serverom: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2>Prijava</h2>
      
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email">Email:</label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
          />
          {errors.email && <span>{errors.email}</span>}
        </div>

        <div>
          <label htmlFor="password">Lozinka:</label>
          <input
            type="password"
            id="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
          />
          {errors.password && <span>{errors.password}</span>}
        </div>

        <div>
          <ReCAPTCHA
            sitekey={process.env.REACT_APP_RECAPTCHA_SITE_KEY}
            onChange={handleCaptchaChange}
          />
          {errors.captcha && <span>{errors.captcha}</span>}
        </div>

        <button type="submit" disabled={loading || !captchaToken}>
          {loading ? 'Učitavanje...' : 'Prijavi se'}
        </button>
      </form>

      {message && <p>{message}</p>}
    </div>
  );
}
