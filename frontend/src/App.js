import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ActivationSuccess from './pages/ActivationSuccess';
import LoginSuccess from './pages/LoginSuccess';
import Activate from './pages/Activate';
import LoginRegister from './pages/LoginRegister/LoginRegister';
import AdminDashboard from './pages/AdminDashboard';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import PasswordManager from './pages/PasswordManager';
import CsrUpload from './pages/CsrUpload';
import CertificateList from './pages/CertificateList';
import IssueCertificate from './pages/IssueCertificate';
import CsrManagement from './pages/CsrManagement';
import Templates from './pages/Templates';
import TwoFactorSetup from './pages/TwoFactorSetup';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LoginRegister />} />
        <Route path="/login-success" element={<LoginSuccess />} />
        <Route path="/activate" element={<Activate />} />
        <Route path="/activation-success" element={<ActivationSuccess />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/password-manager" element={<PasswordManager />} />
        <Route path="/csr-upload" element={<CsrUpload />} />
        <Route path="/certificates" element={<CertificateList />} />
        <Route path="/issue-certificate" element={<IssueCertificate />} />
        <Route path="/csr-management" element={<CsrManagement />} />
        <Route path="/templates" element={<Templates />} />
        <Route path="/2fa-setup" element={<TwoFactorSetup />} />
      </Routes>
    </Router>
  );
}

export default App;