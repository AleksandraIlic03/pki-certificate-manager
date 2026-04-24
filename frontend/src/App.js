import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import RegisterForm from './RegisterForm';
import LoginForm from './LoginForm';
import ActivationSuccess from './pages/ActivationSuccess';
import LoginSuccess from './pages/LoginSuccess';
import Activate from './pages/Activate';
import LoginRegister from './pages/LoginRegister/LoginRegister';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LoginRegister />} />
        <Route path="/login-success" element={<LoginSuccess />} />
        <Route path="/activate" element={<Activate />} />
        <Route path="/activation-success" element={<ActivationSuccess />} />
      </Routes>
    </Router>
  );
}

export default App;