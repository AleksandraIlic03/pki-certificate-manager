import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';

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
      setError('Lozinke se ne poklapaju.');
      return;
    }

    if (newPassword.length < 8) {
      setError('Lozinka mora imati najmanje 8 karaktera.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:8083/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
      });
      const data = await response.json();
      if (response.ok) {
        setMessage('Lozinka je uspešno promenjena! Preusmeravanje na prijavu...');
        setTimeout(() => navigate('/'), 3000);
      } else {
        setError(data.error || 'Greška pri promeni lozinke.');
      }
    } catch (err) {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  };

  if (!token) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh'
      }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.95)',
          borderRadius: '16px',
          padding: '40px',
          maxWidth: '450px',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
        }}>
          <h1 style={{ color: '#c62828' }}>Nevažeći link</h1>
          <p>Link za oporavak lozinke nije validan.</p>
          <a href="/" style={{ color: '#1a1a2e' }}>Nazad na prijavu</a>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      padding: '20px'
    }}>
      <div style={{
        background: 'rgba(255, 255, 255, 0.95)',
        borderRadius: '16px',
        padding: '40px',
        maxWidth: '450px',
        width: '100%',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
      }}>
        <h1 style={{ margin: '0 0 10px 0', color: '#1a1a2e' }}>Nova lozinka</h1>
        <p style={{ color: '#555', marginBottom: '25px' }}>Unesite novu lozinku.</p>

        <form onSubmit={handleSubmit}>
          <input
            type="password"
            placeholder="Nova lozinka"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '12px',
              fontSize: '15px',
              borderRadius: '8px',
              border: '1px solid #ccc',
              marginBottom: '15px',
              boxSizing: 'border-box'
            }}
          />
          <input
            type="password"
            placeholder="Potvrdite lozinku"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '12px',
              fontSize: '15px',
              borderRadius: '8px',
              border: '1px solid #ccc',
              marginBottom: '15px',
              boxSizing: 'border-box'
            }}
          />
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '12px',
              fontSize: '15px',
              cursor: loading ? 'not-allowed' : 'pointer',
              background: '#1a1a2e',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Čuvanje...' : 'Promeni lozinku'}
          </button>
        </form>

        {message && (
          <p style={{ marginTop: '20px', color: '#2e7d32', fontWeight: 'bold', textAlign: 'center' }}>
            {message}
          </p>
        )}

        {error && (
          <p style={{ marginTop: '20px', color: '#c62828', fontWeight: 'bold', textAlign: 'center' }}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}