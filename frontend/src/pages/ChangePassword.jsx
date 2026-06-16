import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function ChangePassword() {
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem('authToken');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('Lozinka mora imati najmanje 8 karaktera.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Lozinke se ne poklapaju.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('https://localhost:8443/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ newPassword })
      });
      const data = await response.json();
      if (response.ok) {
        const role = localStorage.getItem('userRole');
        if (role === 'ADMIN') navigate('/admin');
        else navigate('/login-success');
      } else {
        setError(data.error || 'Greška pri promeni lozinke.');
      }
    } catch {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  };

  const inputStyle = {
    width: '100%', padding: '12px 14px', fontSize: '14px',
    borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(255,255,255,0.1)', color: '#fff', outline: 'none',
    boxSizing: 'border-box', marginBottom: '14px'
  };

  return (
    <div style={{
      minHeight: '100vh', background: 'url(/background.jpg) no-repeat',
      backgroundSize: 'cover', backgroundPosition: 'center',
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      fontFamily: "'Poppins', sans-serif"
    }}>
      <div style={{
        width: '420px', background: 'transparent',
        border: '2px solid rgba(255,255,255,.1)', backdropFilter: 'blur(30px)',
        borderRadius: '10px', boxShadow: '0 0 10px rgba(0,0,0,0.2)',
        color: '#fff', padding: '40px'
      }}>
        <h1 style={{ fontSize: '26px', fontWeight: '700', textAlign: 'center', marginBottom: '10px' }}>
          Promena lozinke
        </h1>
        <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginBottom: '28px' }}>
          Ovo je vaš prvi pristup sistemu. Molimo vas da promenite privremenu lozinku.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            style={inputStyle}
            type="password"
            placeholder="Nova lozinka (min. 8 karaktera)"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            minLength={8}
            maxLength={64}
            required
          />
          <input
            style={inputStyle}
            type="password"
            placeholder="Potvrdite novu lozinku"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            minLength={8}
            maxLength={64}
            required
          />
          {error && (
            <p style={{ color: '#ff6b6b', fontSize: '13px', marginBottom: '14px', padding: '8px', background: 'rgba(255,107,107,0.15)', borderRadius: '6px', border: '1px solid rgba(255,107,107,0.4)' }}>
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            style={{ width: '100%', padding: '12px', fontSize: '15px', cursor: loading ? 'not-allowed' : 'pointer', background: '#fff', color: '#333', border: 'none', borderRadius: '40px', fontWeight: '700', opacity: loading ? 0.7 : 1 }}
          >
            {loading ? 'Čuvanje...' : 'Sačuvaj novu lozinku'}
          </button>
        </form>
      </div>
    </div>
  );
}
