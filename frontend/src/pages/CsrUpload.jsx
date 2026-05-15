import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'http://localhost:8083';

export default function CsrUpload() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');

  const [caCerts, setCaCerts] = useState([]);
  const [csrFile, setCsrFile] = useState(null);
  const [selectedCa, setSelectedCa] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [maxDays, setMaxDays] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    fetchCaCerts();
    fetchSubmissions();
  }, []);

  async function fetchCaCerts() {
    try {
      const res = await fetch(`${BASE_URL}/api/certificates/ca`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setCaCerts(await res.json());
    } catch {
      setError('Could not load CA certificates.');
    }
  }

  async function fetchSubmissions() {
    try {
      const res = await fetch(`${BASE_URL}/api/csr`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setSubmissions(await res.json());
    } catch {}
  }

  function handleCaChange(e) {
    const serial = e.target.value;
    setSelectedCa(serial);
    setDurationDays('');
    if (!serial) { setMaxDays(null); return; }
    const ca = caCerts.find(c => c.serialNumber === serial);
    if (ca) {
      const days = Math.floor((new Date(ca.validTo) - new Date()) / 86400000);
      setMaxDays(days > 0 ? days : 0);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!csrFile) { setError('Please select a CSR .pem file.'); return; }
    if (!selectedCa) { setError('Please select a CA certificate.'); return; }
    if (!durationDays || durationDays <= 0) { setError('Please enter a valid duration.'); return; }

    setLoading(true);
    try {
      const csrPem = await csrFile.text();
      const res = await fetch(`${BASE_URL}/api/csr/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          csrPem,
          caSerialNumber: selectedCa,
          durationDays: parseInt(durationDays),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccess(`CSR submitted successfully! CN: ${data.commonName || '-'}, O: ${data.organization || '-'}`);
        setCsrFile(null);
        setSelectedCa('');
        setDurationDays('');
        setMaxDays(null);
        document.getElementById('csr-file-input').value = '';
        fetchSubmissions();
      } else {
        setError(data.error || 'Failed to submit CSR.');
      }
    } catch (err) {
      setError('Error submitting CSR: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  function statusColor(status) {
    if (status === 'APPROVED') return '#70ff70';
    if (status === 'REJECTED') return '#ff7070';
    return '#ffcc44';
  }

  return (
    <div style={s.page}>
      <div style={s.container}>
        <div style={s.header}>
          <h2 style={s.title}> CSR Upload</h2>
          <button style={s.backBtn} onClick={() => navigate('/login-success')}>← Back</button>
        </div>

        {error && <div style={s.error}>{error}</div>}
        {success && <div style={s.success}>{success}</div>}

        <div style={s.card}>
          <h3 style={s.cardTitle}>Submit Certificate Signing Request</h3>
          <p style={s.hint}>
            Generate a CSR with OpenSSL, upload the .pem file, select a CA and set the desired validity period.
          </p>
          <form onSubmit={handleSubmit} style={s.form}>
            <div style={s.fileRow}>
              <label style={s.fileLabel}>
                CSR File:
                <input
                  id="csr-file-input"
                  type="file"
                  accept=".pem,.csr"
                  style={s.fileInput}
                  onChange={e => setCsrFile(e.target.files[0] || null)}
                  required
                />
              </label>
              {csrFile && <span style={s.fileName}>{csrFile.name}</span>}
            </div>

            <select
              style={s.select}
              value={selectedCa}
              onChange={handleCaChange}
              required
            >
              <option value="">— Select CA certificate —</option>
              {caCerts.length === 0 && (
                <option disabled>No CA certificates available</option>
              )}
              {caCerts.map(ca => (
                <option key={ca.serialNumber} value={ca.serialNumber}>
                  {ca.commonName} ({ca.certificateType}) — valid until {new Date(ca.validTo).toLocaleDateString()}
                </option>
              ))}
            </select>

            {maxDays !== null && (
              <p style={s.hint}>Max allowed duration: <strong style={{ color: '#00aaff' }}>{maxDays} days</strong></p>
            )}

            <input
              style={s.input}
              type="number"
              placeholder="Duration (days)"
              value={durationDays}
              min={1}
              max={maxDays || undefined}
              onChange={e => setDurationDays(e.target.value)}
              required
            />

            <button style={loading ? s.btnDisabled : s.btn} type="submit" disabled={loading}>
              {loading ? 'Submitting...' : 'Submit CSR'}
            </button>
          </form>
        </div>

        <div style={s.card}>
          <h3 style={s.cardTitle}>Your CSR Requests</h3>
          {submissions.length === 0 && (
            <p style={s.empty}>No CSR requests submitted yet.</p>
          )}
          {submissions.map(req => (
            <div key={req.id} style={s.entryCard}>
              <div style={s.entryTop}>
                <div>
                  <span style={s.cnLabel}>{req.commonName || '—'}</span>
                  <span style={s.orgLabel}>{req.organization || ''}</span>
                </div>
                <span style={{ ...s.statusBadge, color: statusColor(req.status) }}>
                  {req.status}
                </span>
              </div>
              <div style={s.entryDetails}>
                {req.country && <span style={s.detail}>C: {req.country}</span>}
                {req.state && <span style={s.detail}>ST: {req.state}</span>}
                {req.locality && <span style={s.detail}>L: {req.locality}</span>}
                {req.organizationalUnit && <span style={s.detail}>OU: {req.organizationalUnit}</span>}
                {req.email && <span style={s.detail}>Email: {req.email}</span>}
              </div>
              <div style={s.entryFooter}>
                <span style={s.footerDetail}>CA: {req.selectedCaSerialNumber}</span>
                <span style={s.footerDetail}>Duration: {req.requestedDurationDays} days</span>
                <span style={s.footerDetail}>{new Date(req.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>

        <div style={s.card}>
          <h3 style={s.cardTitle}>How to generate a CSR</h3>
          <pre style={s.codeBlock}>{`# Step 1 — Generate RSA private key (if you don't have one)
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out private.pem

# Step 2 — Generate CSR (interactive, will prompt for subject info)
openssl req -new -key private.pem -out request.pem

# Or non-interactive (Git Bash on Windows — MSYS_NO_PATHCONV=1 is required):
MSYS_NO_PATHCONV=1 openssl req -new -key private.pem -out request.pem -subj "/CN=John Doe/O=MyOrg/C=RS/ST=Vojvodina/L=Novi Sad/emailAddress=john@example.com"`}</pre>
          <p style={s.hint}>Upload <strong>request.pem</strong> above. Keep <strong>private.pem</strong> safe — never share it.</p>
        </div>
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: 'linear-gradient(135deg, #0a0a1a 0%, #0d1b3e 50%, #0a0a1a 100%)', display: 'flex', justifyContent: 'center', padding: '30px 16px' },
  container: { width: '100%', maxWidth: 700, fontFamily: 'sans-serif', color: '#e0e0e0' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { margin: 0, fontSize: 24, color: '#fff' },
  backBtn: { background: 'none', border: '1px solid rgba(0, 150, 255, 0.3)', color: '#bbb', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
  card: { background: 'rgba(10, 20, 50, 0.85)', border: '1px solid rgba(0, 150, 255, 0.15)', borderRadius: 12, padding: 24, marginBottom: 20, boxShadow: '0 2px 20px rgba(0, 100, 255, 0.1)' },
  cardTitle: { margin: '0 0 12px', fontSize: 17, color: '#00aaff' },
  hint: { color: '#888', fontSize: 13, marginBottom: 14, lineHeight: 1.5 },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  fileRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  fileLabel: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#999' },
  fileInput: { marginTop: 4, color: '#bbb', fontSize: 12 },
  fileName: { color: '#00aaff', fontSize: 12 },
  select: { padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(0, 150, 255, 0.2)', background: 'rgba(0, 20, 60, 0.6)', color: '#eee', fontSize: 14, outline: 'none' },
  input: { padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(0, 150, 255, 0.2)', background: 'rgba(0, 20, 60, 0.6)', color: '#eee', fontSize: 14, outline: 'none' },
  btn: { padding: '11px 0', background: 'linear-gradient(90deg, #0066cc, #00aaff)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, boxShadow: '0 2px 12px rgba(0, 150, 255, 0.3)' },
  btnDisabled: { padding: '11px 0', background: '#333', color: '#666', border: 'none', borderRadius: 8, cursor: 'not-allowed', fontWeight: 600, fontSize: 14 },
  error: { background: 'rgba(60, 10, 10, 0.8)', color: '#ff7070', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, border: '1px solid rgba(255, 70, 70, 0.2)' },
  success: { background: 'rgba(10, 40, 20, 0.8)', color: '#70ff70', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, border: '1px solid rgba(70, 255, 70, 0.2)' },
  empty: { color: '#555', fontStyle: 'italic', textAlign: 'center', padding: '16px 0' },
  entryCard: { background: 'rgba(5, 15, 40, 0.8)', border: '1px solid rgba(0, 150, 255, 0.1)', borderRadius: 10, padding: 16, marginBottom: 12 },
  entryTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cnLabel: { fontWeight: 700, fontSize: 15, color: '#fff', marginRight: 10 },
  orgLabel: { color: '#aaa', fontSize: 13 },
  statusBadge: { fontSize: 12, fontWeight: 700 },
  entryDetails: { display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  detail: { color: '#888', fontSize: 12, background: 'rgba(0, 100, 255, 0.08)', padding: '2px 8px', borderRadius: 4 },
  entryFooter: { display: 'flex', gap: 16, flexWrap: 'wrap' },
  footerDetail: { color: '#555', fontSize: 11 },
  codeBlock: { background: 'rgba(0, 10, 30, 0.8)', color: '#00ddff', padding: 14, borderRadius: 8, fontSize: 12, overflowX: 'auto', lineHeight: 1.7, border: '1px solid rgba(0, 150, 255, 0.1)', whiteSpace: 'pre-wrap' },
};
