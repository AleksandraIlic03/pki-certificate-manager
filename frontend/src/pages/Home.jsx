import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export default function Home() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('https://localhost:8443/api/hello')
      .then(res => res.text())
      .then(data => setMessage(data))
      .catch(err => console.error(err));
  }, []);

  return (
    <div>
      <h1>{message || 'Dobrodošli'}</h1>
      <p>
        <Link to="/register">Idi na registraciju</Link>
      </p>
    </div>
  );
}
