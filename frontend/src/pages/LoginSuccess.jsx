import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LoginSuccess() {
  const navigate = useNavigate();
  const userEmail = localStorage.getItem('userEmail');
  const userRole = localStorage.getItem('userRole');

  useEffect(() => {
    if (!localStorage.getItem('authToken')) {
      navigate('/');
    }
    if (userRole === 'ADMIN') {
      navigate('/admin');
    }
  }, [navigate, userRole]);

  function handleLogout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userRole');
    navigate('/');
  }

  return (
    <div style={s.page}>
      <div style={s.card}>
        <h1 style={s.title}>Welcome!</h1>
        <p style={s.email}>{userEmail}</p>
        <p style={s.role}>Role: {userRole}</p>
        <div style={s.menu}>
          <button style={s.menuBtn} onClick={() => navigate('/certificates')}>
            View Certificates
          </button>
          <button style={s.menuBtn} onClick={() => navigate('/password-manager')}>
            Password Manager
          </button>
          <button style={s.menuBtn} onClick={() => navigate('/csr-upload')}>
            CSR Upload
          </button>
          {userRole === 'CA_USER' && (
            <>
              <button style={s.menuBtn} onClick={() => navigate('/issue-certificate')}>
                Izdaj sertifikat
              </button>
              <button style={s.menuBtn} onClick={() => navigate('/csr-management')}>
                CSR Zahtevi
              </button>
            </>
          )}
        </div>
        <button style={s.logoutBtn} onClick={handleLogout}>Logout</button>
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: 'linear-gradient(135deg, #0a0a1a 0%, #0d1b3e 50%, #0a0a1a 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  card: { background: 'rgba(10, 20, 50, 0.85)', border: '1px solid rgba(0, 150, 255, 0.2)', borderRadius: 14, padding: 36, textAlign: 'center', color: '#e0e0e0', fontFamily: 'sans-serif', minWidth: 300, boxShadow: '0 4px 30px rgba(0, 120, 255, 0.15)' },
  title: { margin: '0 0 8px', fontSize: 26, color: '#fff' },
  email: { color: '#aaa', margin: '0 0 4px' },
  role: { color: '#00aaff', fontWeight: 600, margin: '0 0 24px', textTransform: 'capitalize' },
  menu: { display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 },
  menuBtn: { padding: '12px 20px', background: 'linear-gradient(90deg, #0066cc, #00aaff)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, boxShadow: '0 2px 12px rgba(0, 150, 255, 0.3)' },
  logoutBtn: { padding: '8px 20px', background: 'none', border: '1px solid rgba(0, 150, 255, 0.3)', color: '#aaa', borderRadius: 8, cursor: 'pointer', fontSize: 13 },
};