import { useState } from 'react';
import { FaEnvelope } from 'react-icons/fa';
import './LoginRegister/LoginRegister.css';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('https://localhost:8443/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      if (response.ok) {
        setMessage('Password reset link has been sent to your email.');
      } else {
        setError(data.error || 'Error sending request.');
      }
    } catch (err) {
      setError('Error communicating with the server.');
    }
    setLoading(false);
  };

  return (
    <div className="wrapper" style={{ height: 'auto', padding: '40px' }}>
      <div style={{ width: '100%' }}>
        <form onSubmit={handleSubmit}>
          <h1>Forgot Password</h1>
          <p style={{ textAlign: 'center', fontSize: '14px', margin: '15px 0 20px', opacity: 0.8 }}>
            Enter your email and we'll send you a reset link.
          </p>

          <div className="input-box">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={255}
            />
            <FaEnvelope className="icon" />
          </div>

          {message && <p style={{ fontSize: '13px', color: '#4caf50', textAlign: 'center', margin: '10px 0' }}>{message}</p>}
          {error && <p className="error-message" style={{ textAlign: 'center', margin: '10px 0' }}>{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>

          <div className="register-link">
            <p><a href="/">Back to Login</a></p>
          </div>
        </form>
      </div>
    </div>
  );
}