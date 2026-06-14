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
      const response = await fetch('https://localhost:8443/api/certificates/root', {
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

  if (checking) return null;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'url(/background.jpg) no-repeat',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '20px',
      fontFamily: "'Poppins', sans-serif"
    }}>
      <div style={{
        position: 'relative',
        width: '480px',
        background: 'transparent',
        border: '2px solid rgba(255, 255, 255, .1)',
        backdropFilter: 'blur(30px)',
        borderRadius: '10px',
        boxShadow: '0 0 10px rgba(0, 0, 0, 0.2)',
        color: '#fff',
        padding: '40px',
        textAlign: 'center'
      }}>
        <h1 style={{
          fontSize: '30px',
          marginBottom: '10px',
          fontWeight: '700'
        }}>
          CA Dashboard
        </h1>
        <p style={{
          fontSize: '14px',
          color: 'rgba(255, 255, 255, 0.7)',
          marginBottom: '30px'
        }}>
          Dobrodošli, {localStorage.getItem('userEmail')}
        </p>

        <div style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '25px',
          flexWrap: 'wrap',
          justifyContent: 'center'
        }}>
          <button
            onClick={() => {
              localStorage.removeItem('authToken');
              localStorage.removeItem('userEmail');
              localStorage.removeItem('userRole');
              navigate('/');
            }}
            style={{
              padding: '10px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#fff',
              color: '#333',
              border: 'none',
              borderRadius: '40px',
              fontWeight: '700',
              boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
              flex: '1',
              minWidth: '100px'
            }}
          >
            Odjavi se
          </button>

          <button
            onClick={() => navigate('/certificates')}
            style={{
              padding: '10px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#fff',
              color: '#333',
              border: 'none',
              borderRadius: '40px',
              fontWeight: '700',
              boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
              flex: '1',
              minWidth: '100px'
            }}
          >
            Sertifikati
          </button>
        </div>

        <div style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '25px',
          flexWrap: 'wrap',
          justifyContent: 'center'
        }}>
          <button
            onClick={() => navigate('/issue-certificate')}
            style={{
              padding: '10px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#fff',
              color: '#333',
              border: 'none',
              borderRadius: '40px',
              fontWeight: '700',
              boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
              flex: '1',
              minWidth: '140px'
            }}
          >
            Izdaj sertifikat
          </button>

          <button
            onClick={() => navigate('/csr-management')}
            style={{
              padding: '10px 16px',
              fontSize: '14px',
              cursor: 'pointer',
              background: '#fff',
              color: '#333',
              border: 'none',
              borderRadius: '40px',
              fontWeight: '700',
              boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
              flex: '1',
              minWidth: '110px'
            }}
          >
            CSR Zahtevi
          </button>
        </div>

        <hr style={{
          border: 'none',
          borderTop: '2px solid rgba(255, 255, 255, .1)',
          marginBottom: '25px'
        }} />

        <h2 style={{
          fontSize: '18px',
          marginBottom: '20px',
          fontWeight: '700'
        }}>
          CA Sertifikati
        </h2>

        {!certificate && (
          <button
            onClick={createRootCertificate}
            disabled={loading}
            style={{
              width: '100%',
              padding: '12px 24px',
              fontSize: '15px',
              cursor: loading ? 'not-allowed' : 'pointer',
              background: '#fff',
              color: '#333',
              border: 'none',
              borderRadius: '40px',
              fontWeight: '700',
              boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Kreiranje...' : 'Kreiraj Root Sertifikat'}
          </button>
        )}

        {message && (
          <p style={{
            marginTop: '20px',
            color: '#fff',
            fontWeight: '600',
            textAlign: 'center',
            padding: '10px',
            background: 'rgba(76, 175, 80, 0.3)',
            borderRadius: '5px',
            border: '1px solid rgba(76, 175, 80, 0.5)'
          }}>
            {message}
          </p>
        )}

        {error && (
          <p style={{
            marginTop: '20px',
            color: '#ff6b6b',
            fontWeight: '600',
            textAlign: 'center',
            padding: '10px',
            background: 'rgba(255, 107, 107, 0.2)',
            borderRadius: '5px',
            border: '1px solid rgba(255, 107, 107, 0.4)'
          }}>
            {error}
          </p>
        )}

        {certificate && (
          <div style={{
            marginTop: '20px',
            background: 'rgba(255, 255, 255, .05)',
            padding: '20px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, .1)',
            textAlign: 'left'
          }}>
            <h3 style={{
              margin: '0 0 15px 0',
              fontSize: '16px',
              fontWeight: '700'
            }}>
              Root Sertifikat
            </h3>
            <p style={{
              margin: '8px 0',
              fontSize: '13px',
              lineHeight: '1.6',
              color: 'rgba(255, 255, 255, 0.9)'
            }}>
              <strong>Serijski broj:</strong> {certificate.serialNumber}
            </p>
            <p style={{
              margin: '8px 0',
              fontSize: '13px',
              lineHeight: '1.6',
              color: 'rgba(255, 255, 255, 0.9)',
              wordBreak: 'break-all'
            }}>
              <strong>Common Name:</strong> {certificate.commonName}
            </p>
            <p style={{
              margin: '8px 0',
              fontSize: '13px',
              lineHeight: '1.6',
              color: 'rgba(255, 255, 255, 0.9)'
            }}>
              <strong>Keystore:</strong> {certificate.keystorePath}
            </p>
            {certificate.validFrom && (
              <p style={{
                margin: '8px 0',
                fontSize: '13px',
                lineHeight: '1.6',
                color: 'rgba(255, 255, 255, 0.9)'
              }}>
                <strong>Važi od:</strong> {certificate.validFrom}
              </p>
            )}
            {certificate.validTo && (
              <p style={{
                margin: '8px 0',
                fontSize: '13px',
                lineHeight: '1.6',
                color: 'rgba(255, 255, 255, 0.9)'
              }}>
                <strong>Važi do:</strong> {certificate.validTo}
              </p>
            )}
            <p style={{
              margin: '12px 0 0 0',
              padding: '10px',
              fontSize: '14px',
              fontWeight: '700',
              lineHeight: '1.6',
              background: certificate.revoked ? 'rgba(255, 107, 107, 0.15)' : 'rgba(27, 94, 32, 0.4)',
              border: certificate.revoked ? '1px solid #ff6b6b' : '2px solid #1b5e20',
              borderLeft: certificate.revoked ? '4px solid #ff6b6b' : '4px solid #1b5e20',
              borderRadius: '6px',
              color: '#fff'
            }}>
              <strong>Status:</strong> {certificate.revoked ? 'Povučen' : 'Aktivan'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}