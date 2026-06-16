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
            onClick={handleLogout}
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
          {userRole === 'USER' && (
            <button
              onClick={() => navigate('/password-manager')}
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
              Manager lozinki
            </button>
          )}

          {userRole === 'USER' && (
            <button
              onClick={() => navigate('/csr-upload')}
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
              CSR Upload
            </button>
          )}
        </div>

        <div style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '25px',
          flexWrap: 'wrap',
          justifyContent: 'center'
        }}>
          <button
            onClick={() => navigate('/active-sessions')}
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
            Aktivne sesije
          </button>
        </div>

        {userRole === 'CA_USER' && (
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

            <button
              onClick={() => navigate('/templates')}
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
              Šabloni
            </button>
          </div>
        )}
      </div>
    </div>
  );
}