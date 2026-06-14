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
      setMessage('Token not found');
      return;
    }

    const activateAccount = async () => {
      try {
        const response = await fetch(
          `https://localhost:8443/api/auth/activate?token=${encodeURIComponent(token)}`,
          {
            method: 'GET'
          }
        );

        if (response.ok) {
          setStatus('success');
          setMessage('Account activated successfully!');
        } else {
          setStatus('error');
          const data = await response.json();
          setMessage(data.message || 'Error during account activation');
        }
      } catch (error) {
        setStatus('error');
        setMessage('Error communicating with the server: ' + error.message);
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
          <h2>Activation Successful!</h2>
          <p>{message}</p>
          <p>
            <Link to="/">Go to Login</Link>
          </p>
        </div>
      )}

      {status === 'error' && (
        <div>
          <h2>Error</h2>
          <p>{message}</p>
          <p>
            <Link to="/">Back to Home Page</Link>
          </p>
        </div>
      )}
    </div>
  );
}
