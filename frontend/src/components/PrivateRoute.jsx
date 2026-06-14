import { Navigate } from 'react-router-dom';

const isTokenExpired = (token) => {
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.exp * 1000 < Date.now();
    } catch {
        return true;
    }
};

const clearAuth = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userRole');
};

/**
 * Wraps a route so only authenticated users can access it.
 *
 * Usage:
 *   <PrivateRoute>                        → any authenticated user
 *   <PrivateRoute roles={['ADMIN']}>      → ADMIN only
 *   <PrivateRoute roles={['ADMIN','CA_USER']}>
 */
const PrivateRoute = ({ children, roles }) => {
    const token = localStorage.getItem('authToken');
    const role = localStorage.getItem('userRole');

    if (!token || isTokenExpired(token)) {
        clearAuth();
        return <Navigate to="/" replace />;
    }

    if (roles && !roles.includes(role)) {
        return <Navigate to="/" replace />;
    }

    return children;
};

export default PrivateRoute;
