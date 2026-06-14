import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { FaShieldAlt, FaCheckCircle, FaTimesCircle } from 'react-icons/fa';

const API = 'https://localhost:8443/api/auth/2fa';

const TwoFactorSetup = () => {
    const navigate = useNavigate();
    const token = localStorage.getItem('authToken');

    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [qrCodeUrl, setQrCodeUrl] = useState(null);
    const [secret, setSecret] = useState(null);
    const [setupStep, setSetupStep] = useState('idle'); // idle | scanning

    const [code, setCode] = useState('');
    const [codeError, setCodeError] = useState('');
    const [codeLoading, setCodeLoading] = useState(false);

    const fetchStatus = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/status`, {
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
            });
            if (res.status === 401) { navigate('/'); return; }
            const data = await res.json();
            setStatus(data.enabled);
        } catch {
            setError('Failed to load 2FA status.');
        } finally {
            setLoading(false);
        }
    }, [navigate, token]);

    useEffect(() => {
        if (!token) { navigate('/'); return; }
        fetchStatus();
    }, [token, navigate, fetchStatus]);

    const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const handleSetup = async () => {
        setError('');
        setSuccess('');
        try {
            const res = await fetch(`${API}/setup`, { method: 'POST', headers: authHeaders });
            const data = await res.json();
            if (!res.ok) { setError(data.message || 'Setup failed.'); return; }
            setQrCodeUrl(data.qrCodeUrl);
            setSecret(data.secret);
            setSetupStep('scanning');
        } catch {
            setError('Server error during setup.');
        }
    };

    const handleEnable = async (e) => {
        e.preventDefault();
        setCodeError('');
        if (!/^\d{6}$/.test(code)) { setCodeError('Enter exactly 6 digits.'); return; }
        setCodeLoading(true);
        try {
            const res = await fetch(`${API}/enable`, {
                method: 'POST', headers: authHeaders, body: JSON.stringify({ code })
            });
            const data = await res.json();
            if (!res.ok) { setCodeError(data.message || 'Invalid code.'); return; }
            setSuccess('2FA enabled! Your account is now protected.');
            setStatus(true);
            setSetupStep('idle');
            setQrCodeUrl(null);
            setSecret(null);
            setCode('');
        } catch {
            setCodeError('Server error.');
        } finally {
            setCodeLoading(false);
        }
    };

    const handleDisable = async (e) => {
        e.preventDefault();
        setCodeError('');
        if (!/^\d{6}$/.test(code)) { setCodeError('Enter exactly 6 digits.'); return; }
        setCodeLoading(true);
        try {
            const res = await fetch(`${API}/disable`, {
                method: 'POST', headers: authHeaders, body: JSON.stringify({ code })
            });
            const data = await res.json();
            if (!res.ok) { setCodeError(data.message || 'Invalid code.'); return; }
            setSuccess('2FA has been disabled.');
            setStatus(false);
            setCode('');
        } catch {
            setCodeError('Server error.');
        } finally {
            setCodeLoading(false);
        }
    };

    // ── Styles (glassmorphism — identican ostatku app) ──────────────────────
    const page = {
        minHeight: '100vh',
        background: 'url(/background.jpg) no-repeat center center',
        backgroundSize: 'cover',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '20px',
        fontFamily: "'Poppins', sans-serif",
    };

    const card = {
        width: '420px',
        background: 'transparent',
        border: '2px solid rgba(255,255,255,.1)',
        backdropFilter: 'blur(30px)',
        borderRadius: '10px',
        boxShadow: '0 0 10px rgba(0,0,0,0.2)',
        color: '#fff',
        padding: '40px',
    };

    const btn = {
        width: '100%',
        height: '45px',
        background: '#fff',
        border: 'none',
        outline: 'none',
        borderRadius: '40px',
        boxShadow: '0 0 10px rgba(0,0,0,.1)',
        cursor: 'pointer',
        fontSize: '16px',
        color: '#333',
        fontWeight: '700',
        marginTop: '15px',
        display: 'block',
    };

    const btnGhost = {
        ...btn,
        background: 'transparent',
        border: '2px solid rgba(255,255,255,0.2)',
        color: '#fff',
        boxShadow: 'none',
    };

    const btnRed = {
        ...btn,
        background: 'rgba(255,107,107,0.85)',
        color: '#fff',
        boxShadow: 'none',
    };

    const inputBox = {
        position: 'relative',
        width: '100%',
        height: '50px',
        margin: '15px 0',
    };

    const input = {
        width: '100%',
        height: '100%',
        border: '2px solid rgba(255,255,255,.1)',
        outline: 'none',
        background: 'transparent',
        borderRadius: '40px',
        fontSize: '22px',
        color: '#fff',
        textAlign: 'center',
        letterSpacing: '0.5em',
        boxSizing: 'border-box',
    };

    const small = { color: 'rgba(255,255,255,0.6)', fontSize: '13px', textAlign: 'center' };
    const errStyle = { color: '#ff6b6b', fontSize: '12px', margin: '-10px 0 10px 20px' };
    const okStyle = { color: '#27ae60', fontSize: '13px', textAlign: 'center', margin: '8px 0' };

    if (loading) return (
        <div style={page}>
            <div style={card}><p style={{ textAlign: 'center' }}>Loading...</p></div>
        </div>
    );

    return (
        <div style={page}>
            <div style={card}>

                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                    <FaShieldAlt size={42} color={status ? '#27ae60' : '#fff'} style={{ marginBottom: '10px' }} />
                    <h1 style={{ fontSize: '28px', marginBottom: '6px' }}>Two-Factor Auth</h1>
                    {status
                        ? <p style={{ ...small, color: '#27ae60', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '5px' }}>
                            <FaCheckCircle /> Active
                          </p>
                        : <p style={{ ...small, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '5px' }}>
                            <FaTimesCircle /> Not set up
                          </p>
                    }
                </div>

                {error && <p style={errStyle}>{error}</p>}
                {success && <p style={okStyle}>{success}</p>}

                {/* ── 2FA nije podešena ── */}
                {!status && !success && setupStep === 'idle' && (<>
                    <p style={{ ...small, marginBottom: '20px' }}>
                        Protect your account with Google Authenticator or Authy.
                    </p>
                    <button style={btn} onClick={handleSetup}>Set up 2FA</button>
                    <button style={btnGhost} onClick={() => navigate('/login-success')}>Skip for now</button>
                </>)}

                {!status && !success && setupStep === 'scanning' && qrCodeUrl && (<>
                    <p style={{ ...small, marginBottom: '14px' }}>
                        Scan this QR code with your authenticator app:
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '14px' }}>
                        <div style={{ background: '#fff', padding: '10px', borderRadius: '8px', display: 'inline-block' }}>
                            <QRCodeSVG value={qrCodeUrl} size={170} />
                        </div>
                    </div>
                    <p style={{ ...small, fontSize: '11px', wordBreak: 'break-all', marginBottom: '16px' }}>
                        Manual key: <strong style={{ color: 'rgba(255,255,255,0.8)' }}>{secret}</strong>
                    </p>
                    <form onSubmit={handleEnable}>
                        <p style={{ ...small, marginBottom: '4px' }}>Enter the 6-digit code to confirm:</p>
                        <div style={inputBox}>
                            <input
                                style={input}
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                placeholder="000000"
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                autoFocus
                            />
                        </div>
                        {codeError && <p style={errStyle}>{codeError}</p>}
                        <button style={btn} type="submit" disabled={codeLoading || code.length !== 6}>
                            {codeLoading ? 'Enabling...' : 'Enable 2FA'}
                        </button>
                    </form>
                    <button style={btnGhost} onClick={() => { setSetupStep('idle'); setCode(''); setCodeError(''); }}>
                        Cancel
                    </button>
                </>)}

                {/* ── 2FA je podešena ── */}
                {status && !success && (<>
                    <p style={{ ...small, marginBottom: '20px' }}>
                        Your account is protected with two-factor authentication.
                    </p>
                    <button style={btn} onClick={() => navigate('/login-success')}>Continue to dashboard</button>
                    <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.1)', margin: '24px 0 16px' }} />
                    <p style={{ ...small, marginBottom: '4px' }}>Enter current code to disable 2FA:</p>
                    <form onSubmit={handleDisable}>
                        <div style={inputBox}>
                            <input
                                style={input}
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                placeholder="000000"
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                            />
                        </div>
                        {codeError && <p style={errStyle}>{codeError}</p>}
                        <button style={btnRed} type="submit" disabled={codeLoading || code.length !== 6}>
                            {codeLoading ? 'Disabling...' : 'Disable 2FA'}
                        </button>
                    </form>
                </>)}

                {/* ── Posle akcije ── */}
                {success && (
                    <button style={{ ...btn, marginTop: '16px' }} onClick={() => navigate('/login-success')}>
                        Continue to dashboard
                    </button>
                )}

            </div>
        </div>
    );
};

export default TwoFactorSetup;
