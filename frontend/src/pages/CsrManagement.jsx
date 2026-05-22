import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'http://localhost:8083';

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
    <div style={s.page}>
      <div style={s.card}>
        <h1 style={s.title}>CSR Zahtevi</h1>
        <p style={s.sub}>{localStorage.getItem('userEmail')}</p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button onClick={() => navigate(backPath)} style={s.navBtn}>← Nazad</button>
          <button onClick={fetchPending} style={s.navBtn}>Osveži</button>
        </div>

        <hr style={s.hr} />

        {actionMsg && <p style={s.success}>{actionMsg}</p>}
        {error && <p style={s.err}>{error}</p>}

        {csrs.length === 0 && !error && (
          <p style={{ color: '#888', fontStyle: 'italic', textAlign: 'center' }}>
            Nema pending CSR zahteva.
          </p>
        )}

        {csrs.map(csr => (
          <div key={csr.id} style={s.csrCard}>
            <div style={s.csrHeader}>
              <span style={s.csrId}>#{csr.id}</span>
              <span style={s.badge}>PENDING</span>
            </div>

            <div style={s.grid}>
              <Field label="Common Name" value={csr.commonName} />
              <Field label="Organization" value={csr.organization} />
              <Field label="Country" value={csr.country} />
              <Field label="Email" value={csr.email} />
              <Field label="Trajanje" value={`${csr.requestedDurationDays} dana`} />
              <Field label="CA serial" value={csr.selectedCaSerialNumber} mono />
            </div>

            <p style={s.date}>
              Podnet: {csr.createdAt ? new Date(csr.createdAt).toLocaleString('sr-RS') : '—'}
            </p>

            <div style={s.actions}>
              <button
                onClick={() => handleAction(csr.id, 'approve')}
                disabled={processing === csr.id + 'approve'}
                style={s.approveBtn}
              >
                {processing === csr.id + 'approve' ? 'Obrađujem...' : 'Odobri'}
              </button>
              <button
                onClick={() => handleAction(csr.id, 'reject')}
                disabled={processing === csr.id + 'reject'}
                style={s.rejectBtn}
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
      <span style={{ fontSize: 11, color: '#888', display: 'block' }}>{label}</span>
      <span style={{ fontSize: 13, color: '#222', fontFamily: mono ? 'monospace' : undefined, wordBreak: 'break-all' }}>
        {value}
      </span>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '30px 20px' },
  card: { background: 'rgba(255,255,255,0.97)', borderRadius: 16, padding: '36px 40px', maxWidth: 620, width: '100%', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' },
  title: { margin: '0 0 4px', color: '#1a1a2e', fontSize: 22 },
  sub: { color: '#777', fontSize: 13, margin: '0 0 16px' },
  navBtn: { padding: '7px 14px', fontSize: 13, cursor: 'pointer', background: '#1a1a2e', color: 'white', border: 'none', borderRadius: 6 },
  hr: { border: 'none', borderTop: '1px solid #e0e0e0', marginBottom: 20 },
  success: { color: '#2e7d32', fontWeight: 'bold', fontSize: 13, marginBottom: 10, background: '#e8f5e9', padding: '8px 12px', borderRadius: 6 },
  err: { color: '#c62828', fontWeight: 'bold', fontSize: 13, marginBottom: 10 },
  csrCard: { background: '#f9f9f9', border: '1px solid #ddd', borderRadius: 10, padding: '16px 20px', marginBottom: 14, borderLeft: '4px solid #f9a825' },
  csrHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  csrId: { fontSize: 14, fontWeight: 700, color: '#1a1a2e' },
  badge: { background: '#fff8e1', color: '#f57f17', border: '1px solid #ffe082', borderRadius: 10, padding: '2px 10px', fontSize: 11, fontWeight: 600 },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 20px', marginBottom: 8 },
  date: { fontSize: 11, color: '#aaa', margin: '6px 0 10px' },
  actions: { display: 'flex', gap: 10 },
  approveBtn: { padding: '8px 20px', fontSize: 13, cursor: 'pointer', background: '#2e7d32', color: 'white', border: 'none', borderRadius: 6, fontWeight: 600 },
  rejectBtn: { padding: '8px 20px', fontSize: 13, cursor: 'pointer', background: '#c62828', color: 'white', border: 'none', borderRadius: 6, fontWeight: 600 },
};
