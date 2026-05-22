import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  const token = localStorage.getItem('authToken');

  useEffect(() => {
    if (!token) {
      navigate('/');
      return;
    }
    checkExistingRoot();
  }, []);

  const checkExistingRoot = async () => {
    try {
      const response = await fetch('http://localhost:8083/api/certificates/root', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.exists) {
        setCertificate(data);
      }
    } catch (err) {
      console.error(err);
    }
    setChecking(false);
  };

  const createRootCertificate = async () => {
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('http://localhost:8083/api/certificates/root', {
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

  if (checking) return null;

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
        <h1 style={{ margin: '0 0 5px 0', color: '#1a1a2e' }}>Admin Dashboard</h1>
        <p style={{ color: '#555', marginBottom: '15px' }}>
          Dobrodošli, {localStorage.getItem('userEmail')}
        </p>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              localStorage.removeItem('authToken');
              localStorage.removeItem('userEmail');
              localStorage.removeItem('userRole');
              navigate('/');
            }}
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#c62828',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
            }}
          >
            Odjavi se
          </button>

          <button
            onClick={() => navigate('/certificates')}
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#1a1a2e',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
            }}
          >
            Sertifikati
          </button>

          <button
            onClick={() => navigate('/issue-certificate')}
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#1565c0',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
            }}
          >
            Izdaj sertifikat
          </button>

          <button
            onClick={() => navigate('/csr-management')}
            style={{
              padding: '8px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#2e7d32',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
            }}
          >
            CSR Zahtevi
          </button>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid #ddd', marginBottom: '25px' }} />

        <h2 style={{ color: '#1a1a2e', marginBottom: '15px' }}>CA Sertifikati</h2>

        {!certificate && (
          <button
            onClick={createRootCertificate}
            disabled={loading}
            style={{
              padding: '12px 24px',
              fontSize: '15px',
              cursor: loading ? 'not-allowed' : 'pointer',
              background: '#1a1a2e',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              width: '100%',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Kreiranje...' : 'Kreiraj Root Sertifikat'}
          </button>
        )}

        {message && (
          <p style={{
            marginTop: '20px',
            color: '#2e7d32',
            fontWeight: 'bold',
            textAlign: 'center'
          }}>{message}</p>
        )}

        {error && (
          <p style={{
            marginTop: '20px',
            color: '#c62828',
            fontWeight: 'bold',
            textAlign: 'center'
          }}>{error}</p>
        )}

        {certificate && (
          <div style={{
            marginTop: '20px',
            background: '#f5f5f5',
            padding: '20px',
            borderRadius: '10px',
            border: '1px solid #ddd'
          }}>
            <h3 style={{ margin: '0 0 10px 0', color: '#1a1a2e' }}>Root Sertifikat</h3>
            <p style={{ margin: '5px 0', color: '#333' }}>
              <strong>Serijski broj:</strong> {certificate.serialNumber}
            </p>
            <p style={{ margin: '5px 0', color: '#333', wordBreak: 'break-all' }}>
              <strong>Common Name:</strong> {certificate.commonName}
            </p>
            <p style={{ margin: '5px 0', color: '#333' }}>
              <strong>Keystore:</strong> {certificate.keystorePath}
            </p>
            {certificate.validFrom && (
              <p style={{ margin: '5px 0', color: '#333' }}>
                <strong>Važi od:</strong> {certificate.validFrom}
              </p>
            )}
            {certificate.validTo && (
              <p style={{ margin: '5px 0', color: '#333' }}>
                <strong>Važi do:</strong> {certificate.validTo}
              </p>
            )}
            <p style={{ margin: '5px 0', color: certificate.revoked ? '#c62828' : '#2e7d32' }}>
              <strong>Status:</strong> {certificate.revoked ? 'Povučen' : 'Aktivan'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}