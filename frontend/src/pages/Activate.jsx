import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';

export default function Activate() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');

    if (!token) {
      setStatus('error');
      setMessage('Token nije pronađen');
      return;
    }

    const activateAccount = async () => {
      try {
        const response = await fetch(
          `http://localhost:8083/api/auth/activate?token=${encodeURIComponent(token)}`,
          {
            method: 'GET'
          }
        );

        if (response.ok) {
          setStatus('success');
          setMessage('Nalog je aktiviran uspešno!');
        } else {
          setStatus('error');
          const data = await response.json();
          setMessage(data.message || 'Greška pri aktivaciji naloga');
        }
      } catch (error) {
        setStatus('error');
        setMessage('Greška pri komunikaciji sa serverom: ' + error.message);
      }
    };

    activateAccount();
  }, [searchParams]);

  return (
    <div>
      {status === 'loading' && (
        <div>
          <h2>Aktivacija naloga...</h2>
          <p>Molimo čekajte...</p>
        </div>
      )}

      {status === 'success' && (
        <div>
          <h2>Aktivacija uspešna!</h2>
          <p>{message}</p>
          <p>
            <Link to="/login">Idite na prijavu</Link>
          </p>
        </div>
      )}

      {status === 'error' && (
        <div>
          <h2>Greška pri aktivaciji</h2>
          <p>{message}</p>
          <p>
            <Link to="/">Nazad na početnu stranicu</Link>
          </p>
        </div>
      )}
    </div>
  );
}
