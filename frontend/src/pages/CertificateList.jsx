import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'http://localhost:8083';
const PAGE_SIZE = 4;

export default function CertificateList() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');
  const userRole = localStorage.getItem('userRole');

  const [certificates, setCertificates] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    fetchCertificates();
  }, []);

  async function fetchCertificates() {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/certificates`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setCertificates(await res.json());
      } else if (res.status === 401 || res.status === 403) {
        navigate('/');
      } else {
        const data = await res.json();
        setError(data.error || 'Greška pri učitavanju sertifikata.');
      }
    } catch {
      setError('Greška pri komunikaciji sa serverom.');
    } finally {
      setLoading(false);
    }
  }

  function backPath() {
    if (userRole === 'ADMIN') return '/admin';
    return '/login-success';
  }

  const typeOptions = userRole === 'ADMIN' 
    ? ['ALL', 'ROOT', 'INTERMEDIATE', 'END_ENTITY']
    : ['ALL', 'INTERMEDIATE'];

  const filtered = filter === 'ALL'
    ? certificates
    : certificates.filter(c => c.certificateType === filter);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  function handleFilterChange(opt) {
    setFilter(opt);
    setPage(0);
  }

  function isExpired(validTo) {
    return new Date(validTo) < new Date();
  }

  function statusLabel(cert) {
    if (cert.revoked) return 'Povučen';
    if (isExpired(cert.validTo)) return 'Istekao';
    return 'Aktivan';
  }

  function statusColor(cert) {
    if (cert.revoked) return '#c62828';
    if (isExpired(cert.validTo)) return '#e65100';
    return '#2e7d32';
  }

  function formatDate(dt) {
    if (!dt) return '—';
    return new Date(dt).toLocaleDateString('sr-RS');
  }

  async function downloadCert(serialNumber) {
    try {
      const res = await fetch(`${BASE_URL}/api/certificates/${serialNumber}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Greška pri preuzimanju.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-${serialNumber}.pem`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Greška pri preuzimanju sertifikata.');
    }
  }

  if (loading) return null;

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
        maxWidth: '550px',
        width: '100%',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
      }}>
        <h1 style={{ margin: '0 0 5px 0', color: '#1a1a2e' }}>Sertifikati</h1>
        <p style={{ color: '#555', marginBottom: '15px' }}>
          {localStorage.getItem('userEmail')}
        </p>

        <button
          onClick={() => navigate(backPath())}
          style={{
            padding: '8px 16px',
            fontSize: '14px',
            cursor: 'pointer',
            background: '#1a1a2e',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            marginBottom: '20px'
          }}
        >
          ← Nazad
        </button>

        <hr style={{ border: 'none', borderTop: '1px solid #ddd', marginBottom: '25px' }} />

        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {typeOptions.map(opt => (
            <button
              key={opt}
              onClick={() => handleFilterChange(opt)}
              style={{
                padding: '6px 14px',
                fontSize: '13px',
                cursor: 'pointer',
                background: filter === opt ? '#1a1a2e' : '#f0f0f0',
                color: filter === opt ? 'white' : '#333',
                border: 'none',
                borderRadius: '6px',
              }}
            >
              {opt}
            </button>
          ))}
        </div>

        {error && (
          <p style={{ color: '#c62828', fontWeight: 'bold', textAlign: 'center' }}>{error}</p>
        )}

        {filtered.length === 0 && !error && (
          <p style={{ color: '#888', textAlign: 'center', fontStyle: 'italic' }}>
            Nema sertifikata za prikaz.
          </p>
        )}

        {paginated.map(cert => (
          <div key={cert.serialNumber} style={{
            background: '#f5f5f5',
            padding: '16px 20px',
            borderRadius: '10px',
            border: '1px solid #ddd',
            marginBottom: '10px',
            borderLeft: `4px solid ${statusColor(cert)}`
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <h3 style={{ margin: 0, color: '#1a1a2e', fontSize: '14px', wordBreak: 'break-all' }}>{cert.commonName}</h3>
              <span style={{ color: statusColor(cert), fontWeight: 'bold', fontSize: '12px', marginLeft: '8px', whiteSpace: 'nowrap' }}>
                {statusLabel(cert)}
              </span>
            </div>
            <p style={{ margin: '3px 0', color: '#333', fontSize: '13px' }}>
              <strong>Tip:</strong> {cert.certificateType} &nbsp;|&nbsp; <strong>Org:</strong> {cert.organization}
            </p>
            <p style={{ margin: '3px 0', color: '#333', fontSize: '13px' }}>
              <strong>Važi od:</strong> {formatDate(cert.validFrom)} &nbsp;|&nbsp; <strong>do:</strong> {formatDate(cert.validTo)}
            </p>
            {cert.issuerCommonName && (
              <p style={{ margin: '3px 0', color: '#333', fontSize: '13px' }}>
                <strong>Izdao:</strong> {cert.issuerCommonName}
              </p>
            )}
            {userRole === 'ADMIN' && cert.ownerEmail && (
              <p style={{ margin: '3px 0', color: '#333', fontSize: '13px' }}>
                <strong>Vlasnik:</strong> {cert.ownerEmail}
              </p>
            )}
            <p style={{ margin: '6px 0 0 0', color: '#aaa', fontSize: '11px', fontFamily: 'monospace' }}>
              SN: {cert.serialNumber}
            </p>
            <div style={{ marginTop: '10px' }}>
              <button
                onClick={() => downloadCert(cert.serialNumber)}
                style={{
                  padding: '5px 12px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  background: '#1565c0',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                }}
              >
                Preuzmi PEM
              </button>
            </div>
          </div>
        ))}

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '20px' }}>
            <button
              onClick={() => setPage(p => p - 1)}
              disabled={page === 0}
              style={{
                padding: '6px 16px',
                fontSize: '13px',
                cursor: page === 0 ? 'not-allowed' : 'pointer',
                background: page === 0 ? '#e0e0e0' : '#1a1a2e',
                color: page === 0 ? '#aaa' : 'white',
                border: 'none',
                borderRadius: '6px',
              }}
            >
              ← Prethodna
            </button>
            <span style={{ color: '#555', fontSize: '13px' }}>
              {page + 1} / {totalPages}
            </span>
            <button
              onClick={() => setPage(p => p + 1)}
              disabled={page >= totalPages - 1}
              style={{
                padding: '6px 16px',
                fontSize: '13px',
                cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer',
                background: page >= totalPages - 1 ? '#e0e0e0' : '#1a1a2e',
                color: page >= totalPages - 1 ? '#aaa' : 'white',
                border: 'none',
                borderRadius: '6px',
              }}
            >
              Sledeća →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}