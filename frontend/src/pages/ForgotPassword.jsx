import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function ForgotPassword() {
  const navigate = useNavigate();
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
      const response = await fetch('http://localhost:8083/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      if (response.ok) {
        setMessage(data.message);
      } else {
        setError(data.error || 'Greška pri slanju zahteva.');
      }
    } catch (err) {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  };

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
        <h1 style={{ margin: '0 0 10px 0', color: '#1a1a2e' }}>Oporavak lozinke</h1>
        <p style={{ color: '#555', marginBottom: '25px' }}>
          Unesite email adresu i poslaćemo vam link za promenu lozinke.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email adresa"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
            {loading ? 'Slanje...' : 'Pošalji link'}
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

        <p style={{ marginTop: '20px', textAlign: 'center' }}>
          <a href="/" style={{ color: '#1a1a2e' }}>Nazad na prijavu</a>
        </p>
      </div>
    </div>
  );
}