import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { FaLock } from 'react-icons/fa';
import PasswordStrengthIndicator from '../components/PasswordStrengthIndicator';
import './LoginRegister/LoginRegister.css';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (newPassword.length < 15 || newPassword.length > 64) {
      setError('Password must be between 15 and 64 characters.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('https://localhost:8443/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
      });
      const data = await response.json();
      if (response.ok) {
        setMessage('Password changed successfully! Redirecting...');
        setTimeout(() => navigate('/'), 3000);
      } else {
        setError(data.error || 'Error resetting password.');
      }
    } catch (err) {
      setError('Error communicating with the server.');
    }
    setLoading(false);
  };

  if (!token) {
    return (
      <div className="wrapper" style={{ height: 'auto', padding: '40px' }}>
        <div style={{ width: '100%', textAlign: 'center' }}>
          <h1 style={{ fontSize: '30px' }}>Invalid Link</h1>
          <p style={{ margin: '15px 0', opacity: 0.8 }}>The password reset link is not valid.</p>
          <div className="register-link">
            <p><a href="/">Back to Login</a></p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wrapper" style={{ height: 'auto', padding: '40px' }}>
      <div style={{ width: '100%' }}>
        <form onSubmit={handleSubmit}>
          <h1>New Password</h1>
          <p style={{ textAlign: 'center', fontSize: '14px', margin: '15px 0 20px', opacity: 0.8 }}>
            Enter your new password.
          </p>

          <div className="input-box">
            <input
              type="password"
              placeholder="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              maxLength={64}
            />
            <FaLock className="icon" />
          </div>
          <PasswordStrengthIndicator password={newPassword} />

          <div className="input-box">
            <input
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              maxLength={64}
            />
            <FaLock className="icon" />
          </div>

          {message && <p style={{ fontSize: '13px', color: '#4caf50', textAlign: 'center', margin: '10px 0' }}>{message}</p>}
          {error && <p className="error-message" style={{ textAlign: 'center', margin: '10px 0' }}>{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? 'Saving...' : 'Change Password'}
          </button>

          <div className="register-link">
            <p><a href="/">Back to Login</a></p>
          </div>
        </form>
      </div>
    </div>
  );
}