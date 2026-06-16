import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API = 'https://localhost:8443';

export default function ActiveSessions() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revoking, setRevoking] = useState(null);

  useEffect(() => {
    fetchSessions();
  }, []);

  async function fetchSessions() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/auth/sessions`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` },
      });
      if (!res.ok) throw new Error('Failed to load sessions');
      setSessions(await res.json());
    } catch (e) {
      setError('Could not load sessions.');
    } finally {
      setLoading(false);
    }
  }

  async function revokeSession(jti, isCurrent) {
    setRevoking(jti);
    try {
      const res = await fetch(`${API}/api/auth/sessions/${jti}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` },
      });
      if (!res.ok) throw new Error('Failed to revoke session');

      if (isCurrent) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('userEmail');
        localStorage.removeItem('userRole');
        navigate('/');
      } else {
        setSessions(prev => prev.filter(s => s.jti !== jti));
      }
    } catch (e) {
      setError('Could not revoke session.');
    } finally {
      setRevoking(null);
    }
  }

  function formatDate(isoStr) {
    if (!isoStr) return '—';
    return new Date(isoStr).toLocaleString();
  }

  const cardStyle = {
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: '8px',
    padding: '16px 20px',
    marginBottom: '12px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'url(/background.jpg) no-repeat center center / cover',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      padding: '40px 20px',
      fontFamily: "'Poppins', sans-serif",
    }}>
      <div style={{
        width: '100%',
        maxWidth: '640px',
        background: 'transparent',
        border: '2px solid rgba(255,255,255,.1)',
        backdropFilter: 'blur(30px)',
        borderRadius: '10px',
        color: '#fff',
        padding: '40px',
      }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            background: 'none',
            border: 'none',
            color: 'rgba(255,255,255,0.7)',
            cursor: 'pointer',
            fontSize: '14px',
            marginBottom: '20px',
            padding: 0,
          }}
        >
          ← Nazad
        </button>

        <h2 style={{ margin: '0 0 6px', fontSize: '22px' }}>Aktivne sesije</h2>
        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '13px', marginBottom: '28px' }}>
          Uređaji i pregledači na kojima ste trenutno prijavljeni.
        </p>

        {error && (
          <p style={{ color: '#ff6b6b', fontSize: '13px', marginBottom: '16px' }}>{error}</p>
        )}

        {loading ? (
          <p style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>Učitavanje...</p>
        ) : sessions.length === 0 ? (
          <p style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>Nema aktivnih sesija.</p>
        ) : (
          sessions.map(session => (
            <div key={session.jti} style={cardStyle}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ fontWeight: '600', fontSize: '14px' }}>{session.deviceInfo}</span>
                  {session.currentSession && (
                    <span style={{
                      background: 'rgba(100,220,120,0.25)',
                      color: '#6ddc78',
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '20px',
                      fontWeight: '600',
                    }}>
                      Ova sesija
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.55)', lineHeight: '1.7' }}>
                  <div>IP adresa: {session.ipAddress}</div>
                  <div>Prijava: {formatDate(session.createdAt)}</div>
                  <div>Poslednja aktivnost: {formatDate(session.lastActivity)}</div>
                </div>
              </div>
              <button
                onClick={() => revokeSession(session.jti, session.currentSession)}
                disabled={revoking === session.jti}
                style={{
                  background: session.currentSession ? 'rgba(255,100,100,0.2)' : 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  color: '#fff',
                  borderRadius: '6px',
                  padding: '7px 14px',
                  fontSize: '12px',
                  cursor: revoking === session.jti ? 'not-allowed' : 'pointer',
                  whiteSpace: 'nowrap',
                  opacity: revoking === session.jti ? 0.6 : 1,
                }}
              >
                {revoking === session.jti ? 'Opozivanje...' : 'Opozovi'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
