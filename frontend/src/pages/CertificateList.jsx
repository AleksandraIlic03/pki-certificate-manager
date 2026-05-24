import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'http://localhost:8083';
const PAGE_SIZE = 4;

export default function CertificateList() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');
  const userRole = localStorage.getItem('userRole');

  const [certificates, setCertificates] = useState([]);
  const [treeData, setTreeData] = useState([]);
  const [viewMode, setViewMode] = useState((userRole === 'CA_USER' || userRole === 'ADMIN') ? 'tree' : 'list');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    fetchCertificates();
    if (userRole === 'CA_USER' || userRole === 'ADMIN') fetchTree();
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

  async function fetchTree() {
    try {
      const res = await fetch(`${BASE_URL}/api/certificates/tree`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setTreeData(await res.json());
    } catch {}
  }

  function backPath() {
    if (userRole === 'ADMIN') return '/admin';
    return '/login-success';
  }

  const typeOptions =
    userRole === 'ADMIN'
      ? ['SVI', 'ROOT', 'INTERMEDIATE', 'END_ENTITY']
      : userRole === 'CA_USER'
      ? ['SVI', 'INTERMEDIATE', 'END_ENTITY']
      : ['SVI', 'END_ENTITY'];

  const filtered = filter === 'SVI'
    ? certificates
    : certificates.filter(c => c.certificateType === filter);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  function handleFilterChange(opt) { setFilter(opt); setPage(0); }

  function isExpired(validTo) { return new Date(validTo) < new Date(); }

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
      if (!res.ok) { const data = await res.json(); alert(data.error || 'Greška.'); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-${serialNumber}.pem`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { alert('Greška pri preuzimanju sertifikata.'); }
  }

  if (loading) return null;

  const containerStyle = {
    minHeight: '100vh',
    background: 'url(/background.jpg) no-repeat',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '20px',
    fontFamily: "'Poppins', sans-serif"
  };

  const cardStyle = {
    position: 'relative',
    width: '650px',
    maxWidth: '100%',
    background: 'transparent',
    border: '2px solid rgba(255, 255, 255, .1)',
    backdropFilter: 'blur(30px)',
    borderRadius: '10px',
    boxShadow: '0 0 10px rgba(0, 0, 0, 0.2)',
    color: '#fff',
    padding: '40px',
  };

  const btnStyle = (active) => ({
    padding: '8px 14px',
    fontSize: '13px',
    cursor: 'pointer',
    background: active ? '#fff' : 'rgba(255, 255, 255, .1)',
    color: active ? '#333' : '#fff',
    border: active ? 'none' : '1px solid rgba(255, 255, 255, .2)',
    borderRadius: '40px',
    fontWeight: active ? '700' : '600',
  });

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <h1 style={{ fontSize: '30px', marginBottom: '10px', fontWeight: '700' }}>Sertifikati</h1>
        <p style={{ fontSize: '14px', color: 'rgba(255, 255, 255, 0.7)', marginBottom: '20px' }}>
          {localStorage.getItem('userEmail')}
        </p>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <button onClick={() => navigate(backPath())} style={btnStyle(false)}>← Nazad</button>
          {(userRole === 'CA_USER' || userRole === 'ADMIN') && (
            <>
              <button onClick={() => setViewMode('tree')} style={btnStyle(viewMode === 'tree')}>Lanac</button>
              <button onClick={() => setViewMode('list')} style={btnStyle(viewMode === 'list')}>Lista</button>
            </>
          )}
        </div>

        <hr style={{ border: 'none', borderTop: '2px solid rgba(255, 255, 255, .1)', marginBottom: '25px' }} />

        {error && (
          <p style={{ color: '#ff6b6b', fontWeight: 'bold', padding: '10px', background: 'rgba(255,107,107,0.2)', borderRadius: '5px', marginBottom: '20px' }}>
            {error}
          </p>
        )}

        {viewMode === 'tree' && (userRole === 'CA_USER' || userRole === 'ADMIN') ? (
          treeData.length === 0
            ? <p style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', fontStyle: 'italic', padding: '20px' }}>Nema sertifikata u lancu.</p>
            : treeData.map(node => (
                <TreeNode key={node.serialNumber} node={node} depth={0} onDownload={downloadCert} />
              ))
        ) : (
          <>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {typeOptions.map(opt => (
                <button key={opt} onClick={() => handleFilterChange(opt)} style={btnStyle(filter === opt)}>{opt}</button>
              ))}
            </div>

            {filtered.length === 0 && !error && (
              <p style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', fontStyle: 'italic', padding: '20px' }}>
                Nema sertifikata za prikaz.
              </p>
            )}

            {paginated.map(cert => (
              <CertCard key={cert.serialNumber} cert={cert} userRole={userRole}
                statusLabel={statusLabel} statusColor={statusColor}
                formatDate={formatDate} onDownload={downloadCert} />
            ))}

            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '20px' }}>
                <button onClick={() => setPage(p => p - 1)} disabled={page === 0} style={btnStyle(page !== 0)}>← Prethodna</button>
                <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '13px' }}>{page + 1} / {totalPages}</span>
                <button onClick={() => setPage(p => p + 1)} disabled={page >= totalPages - 1} style={btnStyle(page < totalPages - 1)}>Sledeća →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TreeNode({ node, depth, onDownload, issuerName }) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;

  const isExpiredFn = (v) => new Date(v) < new Date();
  const color = node.revoked ? '#c62828' : isExpiredFn(node.validTo) ? '#e65100' : '#2e7d32';
  const statusLabel = node.revoked ? 'Povučen' : isExpiredFn(node.validTo) ? 'Istekao' : 'Aktivan';
  const typeIcon = { ROOT: '🔐', INTERMEDIATE: '🔑', END_ENTITY: '📄' };

  return (
    <div style={{ marginLeft: depth * 20, marginBottom: '8px' }}>
      <div style={{
        background: 'rgba(255,255,255,.05)',
        border: '1px solid rgba(255,255,255,.1)',
        borderLeft: `4px solid ${color}`,
        borderRadius: '8px',
        padding: '12px 16px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {hasChildren && (
              <button onClick={() => setExpanded(e => !e)} style={{
                background: 'none', border: 'none', color: '#fff', cursor: 'pointer',
                fontSize: '12px', padding: '0 4px', opacity: 0.7
              }}>
                {expanded ? '▼' : '▶'}
              </button>
            )}
            <span style={{ fontSize: '13px' }}>{typeIcon[node.certificateType] || '📄'}</span>
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>{node.commonName}</span>
          </div>
          <span style={{
            fontSize: '11px', fontWeight: 'bold', color: '#fff',
            background: color === '#2e7d32' ? 'rgba(27,94,32,0.4)' : 'rgba(255,107,107,0.15)',
            border: `1px solid ${color}`,
            padding: '2px 8px', borderRadius: '4px'
          }}>
            {statusLabel}
          </span>
        </div>

        {issuerName && (
          <p style={{ margin: '0 0 4px', color: 'rgba(255,255,255,0.5)', fontSize: '11px' }}>
            ↑ Izdao: <span style={{ color: 'rgba(255,255,255,0.75)' }}>{issuerName}</span>
          </p>
        )}

        <p style={{ margin: '2px 0', color: 'rgba(255,255,255,0.8)', fontSize: '12px' }}>
          <strong>Tip:</strong> {node.certificateType} &nbsp;|&nbsp; <strong>Važi do:</strong> {node.validTo}
        </p>
        <p style={{ margin: '2px 0 8px', color: 'rgba(255,255,255,0.5)', fontSize: '11px', fontFamily: 'monospace' }}>
          SN: {node.serialNumber}
        </p>

        <button onClick={() => onDownload(node.serialNumber)} style={{
          padding: '6px 12px', fontSize: '12px', cursor: 'pointer',
          background: '#fff', color: '#333', border: 'none',
          borderRadius: '40px', fontWeight: '700',
        }}>
          Preuzmi PEM
        </button>
      </div>

      {expanded && hasChildren && node.children.map(child => (
        <TreeNode key={child.serialNumber} node={child} depth={depth + 1}
          onDownload={onDownload} issuerName={node.commonName} />
      ))}
    </div>
  );
}

function CertCard({ cert, userRole, statusLabel, statusColor, formatDate, onDownload }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,.05)',
      padding: '16px 20px',
      borderRadius: '10px',
      border: '1px solid rgba(255,255,255,.1)',
      marginBottom: '10px',
      borderLeft: `4px solid ${statusColor(cert)}`
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <h3 style={{ margin: 0, color: '#fff', fontSize: '14px', wordBreak: 'break-all', fontWeight: '700' }}>{cert.commonName}</h3>
        <span style={{
          color: '#fff',
          background: statusColor(cert) === '#2e7d32' ? 'rgba(27,94,32,0.4)' : 'rgba(255,107,107,0.15)',
          border: statusColor(cert) === '#2e7d32' ? '2px solid #1b5e20' : '1px solid #ff6b6b',
          fontWeight: 'bold', fontSize: '12px', marginLeft: '8px', whiteSpace: 'nowrap',
          padding: '4px 8px', borderRadius: '4px'
        }}>
          {statusLabel(cert)}
        </span>
      </div>
      <p style={{ margin: '3px 0', color: 'rgba(255,255,255,0.9)', fontSize: '13px' }}>
        <strong>Tip:</strong> {cert.certificateType} &nbsp;|&nbsp; <strong>Org:</strong> {cert.organization}
      </p>
      <p style={{ margin: '3px 0', color: 'rgba(255,255,255,0.9)', fontSize: '13px' }}>
        <strong>Važi od:</strong> {formatDate(cert.validFrom)} &nbsp;|&nbsp; <strong>do:</strong> {formatDate(cert.validTo)}
      </p>
      {cert.issuerCommonName && (
        <p style={{ margin: '3px 0', color: 'rgba(255,255,255,0.9)', fontSize: '13px' }}>
          <strong>Izdao:</strong> {cert.issuerCommonName}
        </p>
      )}
      {userRole === 'ADMIN' && cert.ownerEmail && (
        <p style={{ margin: '3px 0', color: 'rgba(255,255,255,0.9)', fontSize: '13px' }}>
          <strong>Vlasnik:</strong> {cert.ownerEmail}
        </p>
      )}
      <p style={{ margin: '6px 0 0 0', color: 'rgba(255,255,255,0.6)', fontSize: '11px', fontFamily: 'monospace' }}>
        SN: {cert.serialNumber}
      </p>
      <div style={{ marginTop: '10px' }}>
        <button onClick={() => onDownload(cert.serialNumber)} style={{
          padding: '8px 12px', fontSize: '12px', cursor: 'pointer',
          background: '#fff', color: '#333', border: 'none',
          borderRadius: '40px', fontWeight: '700',
        }}>
          Preuzmi PEM
        </button>
      </div>
    </div>
  );
}