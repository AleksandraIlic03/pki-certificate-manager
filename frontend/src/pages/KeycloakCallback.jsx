import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const KeycloakCallback = () => {
    const navigate = useNavigate();
    const [error, setError] = useState('');

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const errorParam = params.get('error');

        if (errorParam) {
            setError('Keycloak login failed: ' + errorParam);
            return;
        }

        if (!code) {
            setError('No authorization code received.');
            return;
        }

        const codeVerifier = sessionStorage.getItem('pkce_verifier');
        if (!codeVerifier) {
            setError('PKCE verifier missing. Please try again.');
            return;
        }

        const exchangeToken = async () => {
            try {
                const body = new URLSearchParams({
                    grant_type: 'authorization_code',
                    client_id: 'pki-frontend',
                    redirect_uri: 'https://localhost:3000/keycloak-callback',
                    code,
                    code_verifier: codeVerifier,
                });

                const response = await fetch(
                    'https://localhost:9443/realms/bsep/protocol/openid-connect/token',
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: body.toString(),
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    setError(data.error_description || 'Token exchange failed.');
                    return;
                }

                sessionStorage.removeItem('pkce_verifier');

                localStorage.setItem('authToken', data.access_token);
                localStorage.setItem('userRole', 'USER');

                const payload = JSON.parse(atob(data.access_token.split('.')[1]));
                const email = payload.email || payload.preferred_username || '';
                localStorage.setItem('userEmail', email);
                localStorage.setItem('authSource', 'keycloak');

                navigate('/login-success', { replace: true });
            } catch (e) {
                setError('Error during token exchange: ' + e.message);
            }
        };

        exchangeToken();
    }, [navigate]);

    if (error) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', color: 'white', background: '#1a1a2e' }}>
                <div style={{ textAlign: 'center' }}>
                    <h2>Login Failed</h2>
                    <p style={{ color: '#ff6b6b' }}>{error}</p>
                    <button onClick={() => navigate('/')} style={{ marginTop: '16px', padding: '10px 24px', cursor: 'pointer' }}>
                        Back to Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', color: 'white', background: '#1a1a2e' }}>
            <p>Logging in with Keycloak...</p>
        </div>
    );
};

export default KeycloakCallback;
