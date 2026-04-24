import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('authToken')) {
      navigate('/');
    }
  }, [navigate]);

  const createRootCertificate = async () => {
    setLoading(true);
    setMessage('');
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch('http://localhost:8083/api/certificates/root', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (response.ok) {
        setCertificate(data);
        setMessage('Root sertifikat uspešno kreiran i sačuvan!');
      } else {
        setMessage(data.error || 'Greška pri kreiranju sertifikata.');
      }
    } catch (error) {
      setMessage('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto' }}>
      <h1>Admin Dashboard</h1>
      <p>Dobrodošli, {localStorage.getItem('userEmail')}</p>

      <hr />

      <h2>CA Sertifikati</h2>
      <button onClick={createRootCertificate} disabled={loading}
        style={{ padding: '10px 20px', fontSize: '16px', cursor: 'pointer' }}>
        {loading ? 'Kreiranje...' : 'Kreiraj Root Sertifikat'}
      </button>

      {message && <p style={{ marginTop: '20px', fontWeight: 'bold' }}>{message}</p>}

      {certificate && (
        <div style={{ marginTop: '20px', background: '#f0f0f0', padding: '15px', borderRadius: '8px' }}>
          <p><strong>Serijski broj:</strong> {certificate.serialNumber}</p>
          <p><strong>Common Name:</strong> {certificate.commonName}</p>
          <p><strong>Keystore:</strong> {certificate.keystorePath}</p>
        </div>
      )}
    </div>
  );
}