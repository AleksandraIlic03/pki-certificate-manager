import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import PrivateRoute from './components/PrivateRoute';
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
import KeycloakCallback from './pages/KeycloakCallback';
import ActiveSessions from './pages/ActiveSessions';
import ChangePassword from './pages/ChangePassword';

function App() {
  return (
    <Router>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<LoginRegister />} />
        <Route path="/activate" element={<Activate />} />
        <Route path="/activation-success" element={<ActivationSuccess />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/keycloak-callback" element={<KeycloakCallback />} />
        <Route path="/change-password" element={<PrivateRoute><ChangePassword /></PrivateRoute>} />

        {/* Any authenticated user */}
        <Route path="/login-success" element={<PrivateRoute><LoginSuccess /></PrivateRoute>} />
        <Route path="/active-sessions" element={<PrivateRoute><ActiveSessions /></PrivateRoute>} />
        <Route path="/2fa-setup" element={<PrivateRoute><TwoFactorSetup /></PrivateRoute>} />
        <Route path="/password-manager" element={<PrivateRoute roles={['USER']}><PasswordManager /></PrivateRoute>} />
        <Route path="/csr-upload" element={<PrivateRoute roles={['USER']}><CsrUpload /></PrivateRoute>} />
        <Route path="/certificates" element={<PrivateRoute><CertificateList /></PrivateRoute>} />

        {/* Admin and CA users only */}
        <Route path="/issue-certificate" element={<PrivateRoute roles={['ADMIN', 'CA_USER']}><IssueCertificate /></PrivateRoute>} />
        <Route path="/csr-management" element={<PrivateRoute roles={['ADMIN', 'CA_USER']}><CsrManagement /></PrivateRoute>} />
        <Route path="/templates" element={<PrivateRoute roles={['ADMIN', 'CA_USER']}><Templates /></PrivateRoute>} />

        {/* Admin only */}
        <Route path="/admin" element={<PrivateRoute roles={['ADMIN']}><AdminDashboard /></PrivateRoute>} />
      </Routes>
    </Router>
  );
}

export default App;
