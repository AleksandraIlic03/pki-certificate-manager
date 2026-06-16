import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  const [caForm, setCaForm] = useState({ firstName: '', lastName: '', email: '', password: '', organization: '' });
  const [caMessage, setCaMessage] = useState('');
  const [caError, setCaError] = useState('');
  const [caLoading, setCaLoading] = useState(false);
  const [caUsers, setCaUsers] = useState([]);

  const token = localStorage.getItem('authToken');

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    checkExistingRoot();
    loadCaUsers();
  }, []);

  const checkExistingRoot = async () => {
    try {
      const response = await fetch('https://localhost:8443/api/certificates/root', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.exists) setCertificate(data);
    } catch (err) {
      console.error(err);
    }
    setChecking(false);
  };

  const loadCaUsers = async () => {
    try {
      const response = await fetch('https://localhost:8443/api/admin/ca-users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setCaUsers(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const createRootCertificate = async () => {
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('https://localhost:8443/api/certificates/root', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setCertificate({ ...data, exists: true });
        setMessage('Root sertifikat uspešno kreiran i sačuvan!');
      } else {
        setError(data.error || 'Greška pri kreiranju sertifikata.');
      }
    } catch (err) {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  };

  const createCaUser = async (e) => {
    e.preventDefault();
    setCaLoading(true);
    setCaMessage('');
    setCaError('');
    try {
      const response = await fetch('https://localhost:8443/api/admin/create-ca-user', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(caForm)
      });
      const data = await response.json();
      if (response.ok) {
        setCaMessage('CA korisnik uspešno kreiran!');
        setCaForm({ firstName: '', lastName: '', email: '', password: '', organization: '' });
        loadCaUsers();
      } else {
        setCaError(data.error || 'Greška pri kreiranju korisnika.');
      }
    } catch (err) {
      setCaError('Greška pri komunikaciji sa serverom.');
    }
    setCaLoading(false);
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 14px',
    fontSize: '14px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(255,255,255,0.1)',
    color: '#fff',
    outline: 'none',
    boxSizing: 'border-box',
    marginBottom: '10px'
  };

  const btnStyle = {
    padding: '10px 16px',
    fontSize: '14px',
    cursor: 'pointer',
    background: '#fff',
    color: '#333',
    border: 'none',
    borderRadius: '40px',
    fontWeight: '700',
    boxShadow: '0 0 10px rgba(0,0,0,0.1)',
    flex: '1',
    minWidth: '100px'
  };

  if (checking) return null;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'url(/background.jpg) no-repeat',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      padding: '40px 20px',
      fontFamily: "'Poppins', sans-serif"
    }}>
      <div style={{
        width: '520px',
        background: 'transparent',
        border: '2px solid rgba(255,255,255,.1)',
        backdropFilter: 'blur(30px)',
        borderRadius: '10px',
        boxShadow: '0 0 10px rgba(0,0,0,0.2)',
        color: '#fff',
        padding: '40px'
      }}>
        <h1 style={{ fontSize: '30px', marginBottom: '10px', fontWeight: '700', textAlign: 'center' }}>
          CA Dashboard
        </h1>
        <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)', marginBottom: '30px', textAlign: 'center' }}>
          Dobrodošli, {localStorage.getItem('userEmail')}
        </p>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
          <button onClick={() => { localStorage.removeItem('authToken'); localStorage.removeItem('userEmail'); localStorage.removeItem('userRole'); navigate('/'); }} style={btnStyle}>
            Odjavi se
          </button>
          <button onClick={() => navigate('/certificates')} style={btnStyle}>Sertifikati</button>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
          <button onClick={() => navigate('/issue-certificate')} style={{ ...btnStyle, minWidth: '140px' }}>
            Izdaj sertifikat
          </button>
          <button onClick={() => navigate('/csr-management')} style={{ ...btnStyle, minWidth: '110px' }}>
            CSR Zahtevi
          </button>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '25px', flexWrap: 'wrap' }}>
          <button onClick={() => navigate('/active-sessions')} style={{ ...btnStyle, minWidth: '140px' }}>
            Aktivne sesije
          </button>
        </div>

        <hr style={{ border: 'none', borderTop: '2px solid rgba(255,255,255,.1)', marginBottom: '25px' }} />

        {/* Root sertifikat */}
        <h2 style={{ fontSize: '18px', marginBottom: '20px', fontWeight: '700' }}>CA Sertifikati</h2>

        {!certificate && (
          <button onClick={createRootCertificate} disabled={loading} style={{ width: '100%', padding: '12px 24px', fontSize: '15px', cursor: loading ? 'not-allowed' : 'pointer', background: '#fff', color: '#333', border: 'none', borderRadius: '40px', fontWeight: '700', opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Kreiranje...' : 'Kreiraj Root Sertifikat'}
          </button>
        )}

        {message && <p style={{ marginTop: '15px', color: '#fff', fontWeight: '600', padding: '10px', background: 'rgba(76,175,80,0.3)', borderRadius: '5px', border: '1px solid rgba(76,175,80,0.5)' }}>{message}</p>}
        {error && <p style={{ marginTop: '15px', color: '#ff6b6b', fontWeight: '600', padding: '10px', background: 'rgba(255,107,107,0.2)', borderRadius: '5px', border: '1px solid rgba(255,107,107,0.4)' }}>{error}</p>}

        {certificate && (
          <div style={{ marginTop: '20px', background: 'rgba(255,255,255,.05)', padding: '20px', borderRadius: '10px', border: '1px solid rgba(255,255,255,.1)' }}>
            <h3 style={{ margin: '0 0 15px 0', fontSize: '16px', fontWeight: '700' }}>Root Sertifikat</h3>
            <p style={{ margin: '8px 0', fontSize: '13px', color: 'rgba(255,255,255,0.9)' }}><strong>Serijski broj:</strong> {certificate.serialNumber}</p>
            <p style={{ margin: '8px 0', fontSize: '13px', color: 'rgba(255,255,255,0.9)', wordBreak: 'break-all' }}><strong>Common Name:</strong> {certificate.commonName}</p>
            {certificate.validFrom && <p style={{ margin: '8px 0', fontSize: '13px', color: 'rgba(255,255,255,0.9)' }}><strong>Važi od:</strong> {certificate.validFrom}</p>}
            {certificate.validTo && <p style={{ margin: '8px 0', fontSize: '13px', color: 'rgba(255,255,255,0.9)' }}><strong>Važi do:</strong> {certificate.validTo}</p>}
            <p style={{ margin: '12px 0 0 0', padding: '10px', fontSize: '14px', fontWeight: '700', background: certificate.revoked ? 'rgba(255,107,107,0.15)' : 'rgba(27,94,32,0.4)', border: certificate.revoked ? '1px solid #ff6b6b' : '2px solid #1b5e20', borderLeft: certificate.revoked ? '4px solid #ff6b6b' : '4px solid #1b5e20', borderRadius: '6px', color: '#fff' }}>
              <strong>Status:</strong> {certificate.revoked ? 'Povučen' : 'Aktivan'}
            </p>
          </div>
        )}

        <hr style={{ border: 'none', borderTop: '2px solid rgba(255,255,255,.1)', margin: '30px 0 25px' }} />

        {/* Kreiranje CA korisnika */}
        <h2 style={{ fontSize: '18px', marginBottom: '20px', fontWeight: '700' }}>Kreiraj CA Korisnika</h2>

        <form onSubmit={createCaUser}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              style={inputStyle}
              placeholder="Ime"
              value={caForm.firstName}
              onChange={e => setCaForm({ ...caForm, firstName: e.target.value })}
              required
            />
            <input
              style={inputStyle}
              placeholder="Prezime"
              value={caForm.lastName}
              onChange={e => setCaForm({ ...caForm, lastName: e.target.value })}
              required
            />
          </div>
          <input
            style={inputStyle}
            type="email"
            placeholder="Email"
            value={caForm.email}
            onChange={e => setCaForm({ ...caForm, email: e.target.value })}
            required
          />
          <input
            style={inputStyle}
            placeholder="Organizacija"
            value={caForm.organization}
            onChange={e => setCaForm({ ...caForm, organization: e.target.value })}
            required
          />
          <input
            style={inputStyle}
            type="password"
            placeholder="Lozinka (min. 8 karaktera)"
            value={caForm.password}
            onChange={e => setCaForm({ ...caForm, password: e.target.value })}
            required
          />
          <button
            type="submit"
            disabled={caLoading}
            style={{ width: '100%', padding: '12px 24px', fontSize: '15px', cursor: caLoading ? 'not-allowed' : 'pointer', background: '#fff', color: '#333', border: 'none', borderRadius: '40px', fontWeight: '700', opacity: caLoading ? 0.7 : 1 }}
          >
            {caLoading ? 'Kreiranje...' : 'Kreiraj CA Korisnika'}
          </button>
        </form>

        {caMessage && <p style={{ marginTop: '15px', color: '#fff', fontWeight: '600', padding: '10px', background: 'rgba(76,175,80,0.3)', borderRadius: '5px', border: '1px solid rgba(76,175,80,0.5)' }}>{caMessage}</p>}
        {caError && <p style={{ marginTop: '15px', color: '#ff6b6b', fontWeight: '600', padding: '10px', background: 'rgba(255,107,107,0.2)', borderRadius: '5px', border: '1px solid rgba(255,107,107,0.4)' }}>{caError}</p>}

        {/* Lista CA korisnika */}
        {caUsers.length > 0 && (
          <div style={{ marginTop: '20px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '12px' }}>CA Korisnici</h3>
            {caUsers.map((u, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,.05)', padding: '12px 16px', borderRadius: '8px', border: '1px solid rgba(255,255,255,.1)', marginBottom: '8px', fontSize: '13px' }}>
                <p style={{ margin: '0 0 4px', fontWeight: '600' }}>{u.firstName} {u.lastName}</p>
                <p style={{ margin: '0 0 2px', color: 'rgba(255,255,255,0.7)' }}>{u.email}</p>
                <p style={{ margin: '0', color: 'rgba(255,255,255,0.5)' }}>{u.organization}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}