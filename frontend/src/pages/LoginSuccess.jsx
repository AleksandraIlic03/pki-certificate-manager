import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LoginSuccess() {
  const navigate = useNavigate();
  const userEmail = localStorage.getItem('userEmail');

  useEffect(() => {
    // Ako nema tokena, preusmeri na login
    if (!localStorage.getItem('authToken')) {
      navigate('/login');
    }
  }, [navigate]);

  return (
    <div>
      <h1>Uspešno ste se ulogovali!</h1>
      <p>Dobrodošli, {userEmail}!</p>
      <a href="/">Nazad na početnu stranicu</a>
    </div>
  );
}
