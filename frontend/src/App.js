import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import RegisterForm from './RegisterForm';
import LoginForm from './LoginForm';
import Home from './pages/Home';
import ActivationSuccess from './pages/ActivationSuccess';
import LoginSuccess from './pages/LoginSuccess';
import Activate from './pages/Activate';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginForm />} />
        <Route path="/login-success" element={<LoginSuccess />} />
        <Route path="/register" element={<RegisterForm />} />
        <Route path="/activate" element={<Activate />} />
        <Route path="/activation-success" element={<ActivationSuccess />} />
      </Routes>
    </Router>
  );
}

export default App;