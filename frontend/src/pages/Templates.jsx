import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'https://localhost:8443';

const KEY_USAGES = [
  { value: 'DIGITAL_SIGNATURE', label: 'Digital Signature' },
  { value: 'NON_REPUDIATION',   label: 'Non Repudiation' },
  { value: 'KEY_ENCIPHERMENT',  label: 'Key Encipherment' },
  { value: 'KEY_CERT_SIGN',     label: 'Key Cert Sign' },
  { value: 'CRL_SIGN',          label: 'CRL Sign' },
];

const EXT_KEY_USAGES = [
  { value: 'SERVER_AUTH',      label: 'Server Authentication' },
  { value: 'CLIENT_AUTH',      label: 'Client Authentication' },
  { value: 'EMAIL_PROTECTION', label: 'Email Protection' },
  { value: 'CODE_SIGNING',     label: 'Code Signing' },
];

export default function Templates() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');
  const userRole = localStorage.getItem('userRole');

  const [templates, setTemplates] = useState([]);
  const [caCerts, setCaCerts] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    caIssuerSerialNumber: '',
    cnRegex: '',
    sanRegex: '',
    maxTtlDays: '',
    keyUsages: [],
    extendedKeyUsages: [],
  });

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    if (userRole === 'USER') { navigate('/login-success'); return; }
    fetchTemplates();
    fetchCaCerts();
  }, []);

  async function fetchTemplates() {
    try {
      const res = await fetch(`${BASE_URL}/api/templates`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setTemplates(await res.json());
    } catch {}
  }

  async function fetchCaCerts() {
    try {
      const res = await fetch(`${BASE_URL}/api/certificates/ca`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setCaCerts(await res.json());
    } catch {}
  }

  function toggleUsage(field, value) {
    setForm(f => ({
      ...f,
      [field]: f[field].includes(value)
        ? f[field].filter(v => v !== value)
        : [...f[field], value],
    }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!form.name.trim()) { setError('Template name is required.'); return; }
    if (!form.caIssuerSerialNumber) { setError('Select a CA issuer.'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...form,
          maxTtlDays: form.maxTtlDays ? parseInt(form.maxTtlDays) : null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(`Template "${data.name}" created.`);
        setForm({ name: '', caIssuerSerialNumber: '', cnRegex: '', sanRegex: '', maxTtlDays: '', keyUsages: [], extendedKeyUsages: [] });
        fetchTemplates();
      } else {
        setError(data.error || 'Failed to create template.');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    try {
      const res = await fetch(`${BASE_URL}/api/templates/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setTemplates(prev => prev.filter(t => t.id !== id));
      else { const d = await res.json(); setError(d.error || 'Failed to delete.'); }
    } catch { setError('Error deleting template.'); }
  }

  const backPath = userRole === 'ADMIN' ? '/admin' : '/login-success';

  return (
    <div style={s.page}>
      <div style={s.container}>
        <div style={s.header}>
          <h2 style={s.title}>Šabloni sertifikata</h2>
          <button style={s.backBtn} onClick={() => navigate(backPath)}>← Nazad</button>
        </div>

        {error && <div style={s.error}>{error}</div>}
        {success && <div style={s.success}>{success}</div>}

        {/* Create form */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>Novi šablon</h3>
          <form onSubmit={handleCreate} style={s.form}>
            <input style={s.input} placeholder="Naziv šablona *" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required maxLength={255} />

            <select style={s.select} value={form.caIssuerSerialNumber}
              onChange={e => setForm(f => ({ ...f, caIssuerSerialNumber: e.target.value }))} required>
              <option value="">— Izaberi CA issuer —</option>
              {caCerts.map(ca => (
                <option key={ca.serialNumber} value={ca.serialNumber}>
                  {ca.commonName} ({ca.certificateType})
                </option>
              ))}
            </select>

            <input style={s.input} placeholder="CN regex (npr. .*\.ftn\.com)" value={form.cnRegex}
              onChange={e => setForm(f => ({ ...f, cnRegex: e.target.value }))} maxLength={512} />

            <input style={s.input} placeholder="SAN regex (opciono)" value={form.sanRegex}
              onChange={e => setForm(f => ({ ...f, sanRegex: e.target.value }))} maxLength={512} />

            <input style={s.input} type="number" placeholder="Max TTL (dani, opciono)" value={form.maxTtlDays}
              onChange={e => setForm(f => ({ ...f, maxTtlDays: e.target.value }))} min={1} />

            <div>
              <p style={s.label}>Key Usage:</p>
              <div style={s.checkGroup}>
                {KEY_USAGES.map(ku => (
                  <label key={ku.value} style={s.checkLabel}>
                    <input type="checkbox" checked={form.keyUsages.includes(ku.value)}
                      onChange={() => toggleUsage('keyUsages', ku.value)} />
                    {ku.label}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p style={s.label}>Extended Key Usage:</p>
              <div style={s.checkGroup}>
                {EXT_KEY_USAGES.map(eku => (
                  <label key={eku.value} style={s.checkLabel}>
                    <input type="checkbox" checked={form.extendedKeyUsages.includes(eku.value)}
                      onChange={() => toggleUsage('extendedKeyUsages', eku.value)} />
                    {eku.label}
                  </label>
                ))}
              </div>
            </div>

            <button style={loading ? s.btnDisabled : s.btn} type="submit" disabled={loading}>
              {loading ? 'Kreiranje...' : 'Kreiraj šablon'}
            </button>
          </form>
        </div>

        {/* Templates list */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>Moji šabloni</h3>
          {templates.length === 0 && <p style={s.empty}>Nema kreiranh šablona.</p>}
          {templates.map(t => (
            <div key={t.id} style={s.templateCard}>
              <div style={s.templateTop}>
                <span style={s.templateName}>{t.name}</span>
                <button style={s.btnDelete} onClick={() => handleDelete(t.id)}>Obriši</button>
              </div>
              <div style={s.templateGrid}>
                <Detail label="CA Issuer" value={t.caIssuerSerialNumber} mono />
                {t.cnRegex && <Detail label="CN regex" value={t.cnRegex} mono />}
                {t.sanRegex && <Detail label="SAN regex" value={t.sanRegex} mono />}
                {t.maxTtlDays && <Detail label="Max TTL" value={`${t.maxTtlDays} dana`} />}
                {t.keyUsages?.length > 0 && <Detail label="Key Usage" value={t.keyUsages.join(', ')} />}
                {t.extendedKeyUsages?.length > 0 && <Detail label="Ext. Key Usage" value={t.extendedKeyUsages.join(', ')} />}
              </div>
              <p style={s.meta}>Kreiran: {new Date(t.createdAt).toLocaleString('sr-RS')}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value, mono }) {
  return (
    <div style={{ marginBottom: 4 }}>
      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', display: 'block' }}>{label}</span>
      <span style={{ fontSize: 13, color: '#eee', fontFamily: mono ? 'monospace' : undefined }}>{value}</span>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: 'linear-gradient(135deg, #0a0a1a 0%, #0d1b3e 50%, #0a0a1a 100%)', display: 'flex', justifyContent: 'center', padding: '30px 16px' },
  container: { width: '100%', maxWidth: 700, fontFamily: 'sans-serif', color: '#e0e0e0' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { margin: 0, fontSize: 24, color: '#fff' },
  backBtn: { background: 'none', border: '1px solid rgba(0,150,255,0.3)', color: '#bbb', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
  card: { background: 'rgba(10,20,50,0.85)', border: '1px solid rgba(0,150,255,0.15)', borderRadius: 12, padding: 24, marginBottom: 20 },
  cardTitle: { margin: '0 0 16px', fontSize: 17, color: '#00aaff' },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  input: { padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(0,150,255,0.2)', background: 'rgba(0,20,60,0.6)', color: '#eee', fontSize: 14, outline: 'none' },
  select: { padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(0,150,255,0.2)', background: 'rgba(0,20,60,0.6)', color: '#eee', fontSize: 14, outline: 'none' },
  label: { margin: '4px 0', fontSize: 12, color: '#999' },
  checkGroup: { display: 'flex', flexWrap: 'wrap', gap: '8px 16px' },
  checkLabel: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#ccc', cursor: 'pointer' },
  btn: { padding: '11px 0', background: 'linear-gradient(90deg,#0066cc,#00aaff)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 },
  btnDisabled: { padding: '11px 0', background: '#333', color: '#666', border: 'none', borderRadius: 8, cursor: 'not-allowed', fontWeight: 600, fontSize: 14 },
  error: { background: 'rgba(60,10,10,0.8)', color: '#ff7070', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, border: '1px solid rgba(255,70,70,0.2)' },
  success: { background: 'rgba(10,40,20,0.8)', color: '#70ff70', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, border: '1px solid rgba(70,255,70,0.2)' },
  empty: { color: '#555', fontStyle: 'italic', textAlign: 'center', padding: '16px 0' },
  templateCard: { background: 'rgba(5,15,40,0.8)', border: '1px solid rgba(0,150,255,0.1)', borderRadius: 10, padding: 16, marginBottom: 12 },
  templateTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  templateName: { fontWeight: 700, fontSize: 15, color: '#00aaff' },
  templateGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 20px', marginBottom: 8 },
  btnDelete: { padding: '4px 12px', background: 'rgba(60,10,10,0.6)', color: '#ff7070', border: '1px solid rgba(255,70,70,0.2)', borderRadius: 5, cursor: 'pointer', fontSize: 12 },
  meta: { fontSize: 11, color: '#555', margin: 0 },
};
