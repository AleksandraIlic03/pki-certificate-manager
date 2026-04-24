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

  return (
    <div>
      <h1>Uspešno ste se ulogovali!</h1>
      <p>Dobrodošli, {userEmail}!</p>
      <a href="/">Nazad na početnu stranicu</a>
    </div>
  );
}