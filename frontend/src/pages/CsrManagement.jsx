import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'https://localhost:8443';

export default function CsrManagement() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');
  const userRole = localStorage.getItem('userRole');

  const [csrs, setCsrs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [processing, setProcessing] = useState(null);

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    if (userRole === 'USER') { navigate('/login-success'); return; }
    fetchPending();
  }, []);

  async function fetchPending() {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/csr/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setCsrs(await res.json());
      } else {
        const data = await res.json();
        setError(data.error || 'Greška pri učitavanju CSR zahteva.');
      }
    } catch {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  }

  async function handleAction(csrId, action) {
    setProcessing(csrId + action);
    setActionMsg('');
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/csr/${csrId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setActionMsg(action === 'approve'
          ? `CSR #${csrId} odobren — sertifikat izdat.`
          : `CSR #${csrId} odbijen.`);
        setCsrs(prev => prev.filter(c => c.id !== csrId));
      } else {
        setError(data.error || 'Greška pri obradi zahteva.');
      }
    } catch {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setProcessing(null);
  }

  const backPath = userRole === 'ADMIN' ? '/admin' : '/login-success';

  if (loading) return null;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'url(/background.jpg) no-repeat',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      padding: '30px 20px',
      fontFamily: "'Poppins', sans-serif"
    }}>
      <div style={{
        position: 'relative',
        maxWidth: '750px',
        width: '100%',
        background: 'transparent',
        border: '2px solid rgba(255, 255, 255, .1)',
        backdropFilter: 'blur(30px)',
        borderRadius: '10px',
        boxShadow: '0 0 10px rgba(0, 0, 0, 0.2)',
        color: '#fff',
        padding: '40px'
      }}>
        <button onClick={() => navigate(backPath)} style={{
          padding: '8px 16px',
          fontSize: '13px',
          cursor: 'pointer',
          background: '#fff',
          color: '#333',
          border: 'none',
          borderRadius: '40px',
          fontWeight: '700',
          marginBottom: '16px'
        }}>
          ← Nazad
        </button>

        <h1 style={{
          margin: '6px 0 16px',
          color: '#fff',
          fontSize: 28,
          fontWeight: '700'
        }}>
          CSR Zahtevi
        </h1>

        <p style={{
          fontSize: '14px',
          color: 'rgba(255, 255, 255, 0.7)',
          marginBottom: '30px'
        }}>
          {localStorage.getItem('userEmail')}
        </p>

        <hr style={{
          border: 'none',
          borderTop: '2px solid rgba(255, 255, 255, .1)',
          marginBottom: '25px'
        }} />

        {actionMsg && <p style={{
          color: '#1b5e20',
          fontWeight: 'bold',
          fontSize: 14,
          marginBottom: 14,
          background: 'rgba(27, 94, 32, 0.2)',
          padding: '10px 12px',
          borderRadius: 6,
          border: '1px solid rgba(27, 94, 32, 0.4)'
        }}>{actionMsg}</p>}
        
        {error && <p style={{
          color: '#ff6b6b',
          fontWeight: 'bold',
          fontSize: 14,
          marginBottom: 14,
          background: 'rgba(255, 107, 107, 0.2)',
          padding: '10px 12px',
          borderRadius: 6,
          border: '1px solid rgba(255, 107, 107, 0.4)'
        }}>{error}</p>}

        {csrs.length === 0 && !error && (
          <p style={{ color: 'rgba(255, 255, 255, 0.6)', fontStyle: 'italic', textAlign: 'center', marginTop: 20 }}>
            Nema pending CSR zahteva.
          </p>
        )}

        {csrs.map(csr => (
          <div key={csr.id} style={{
            background: 'rgba(255, 255, 255, .05)',
            border: '1px solid rgba(255, 255, 255, .1)',
            borderRadius: 10,
            padding: '16px 20px',
            marginBottom: 14,
            borderLeft: '4px solid #1b5e20'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>#{csr.id}</span>
              <span style={{ background: 'rgba(27, 94, 32, 0.3)', color: '#fff', border: '1px solid #1b5e20', borderRadius: 10, padding: '2px 10px', fontSize: 11, fontWeight: 600 }}>PENDING</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 20px', marginBottom: 8 }}>
              <Field label="Common Name" value={csr.commonName} />
              <Field label="Organization" value={csr.organization} />
              <Field label="Country" value={csr.country} />
              <Field label="Email" value={csr.email} />
              <Field label="Trajanje" value={`${csr.requestedDurationDays} dana`} />
              <Field label="CA serial" value={csr.selectedCaSerialNumber} mono />
            </div>

            <p style={{
              fontSize: 11,
              color: 'rgba(255, 255, 255, 0.6)',
              margin: '6px 0 10px'
            }}>
              Podnet: {csr.createdAt ? new Date(csr.createdAt).toLocaleString('sr-RS') : '—'}
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => handleAction(csr.id, 'approve')}
                disabled={processing === csr.id + 'approve'}
                style={{
                  padding: '8px 16px',
                  fontSize: 13,
                  cursor: processing === csr.id + 'approve' ? 'not-allowed' : 'pointer',
                  background: '#1b5e20',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '40px',
                  fontWeight: '700',
                  opacity: processing === csr.id + 'approve' ? 0.7 : 1
                }}
              >
                {processing === csr.id + 'approve' ? 'Obrađujem...' : 'Odobri'}
              </button>
              <button
                onClick={() => handleAction(csr.id, 'reject')}
                disabled={processing === csr.id + 'reject'}
                style={{
                  padding: '8px 16px',
                  fontSize: 13,
                  cursor: processing === csr.id + 'reject' ? 'not-allowed' : 'pointer',
                  background: '#ff6b6b',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '40px',
                  fontWeight: '700',
                  opacity: processing === csr.id + 'reject' ? 0.7 : 1
                }}
              >
                {processing === csr.id + 'reject' ? 'Obrađujem...' : 'Odbij'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, value, mono }) {
  if (!value) return null;
  return (
    <div>
      <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', display: 'block' }}>{label}</span>
      <span style={{ fontSize: 13, color: '#fff', fontFamily: mono ? 'monospace' : undefined, wordBreak: 'break-all' }}>
        {value}
      </span>
    </div>
  );
}
