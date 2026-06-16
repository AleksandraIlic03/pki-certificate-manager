import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'https://localhost:8443';

function pemToArrayBuffer(pem) {
  const base64 = pem
    .replace(/-----BEGIN [^-]+-----/, '')
    .replace(/-----END [^-]+-----/, '')
    .replace(/\s+/g, '');
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    view[i] = binary.charCodeAt(i);
  }
  return buffer;
}

async function encryptWithPublicKey(publicKeyPem, plaintext) {
  const keyBuffer = pemToArrayBuffer(publicKeyPem);
  const cryptoKey = await window.crypto.subtle.importKey(
    'spki',
    keyBuffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    cryptoKey,
    encoded
  );
  return btoa(String.fromCharCode(...new Uint8Array(encrypted)));
}

async function decryptWithPrivateKey(privateKeyPem, base64Ciphertext) {
  const keyBuffer = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await window.crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
  const cipherBuffer = Uint8Array.from(atob(base64Ciphertext), c => c.charCodeAt(0)).buffer;
  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    cryptoKey,
    cipherBuffer
  );
  return new TextDecoder().decode(decrypted);
}

export default function PasswordManager() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');

  const [entries, setEntries] = useState([]);
  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [form, setForm] = useState({ siteName: '', username: '', password: '' });
  const [publicKeyFile, setPublicKeyFile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [decryptedPasswords, setDecryptedPasswords] = useState({});
  const [loading, setLoading] = useState(false);
  const privateKeyRefs = useRef({});

  const [shareModal, setShareModal] = useState(null);
  const [shareEmail, setShareEmail] = useState('');
  const [sharePrivKeyFile, setSharePrivKeyFile] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState('');

  const [regKeyFile, setRegKeyFile] = useState(null);
  const [regKeyLoading, setRegKeyLoading] = useState(false);
  const [regKeySuccess, setRegKeySuccess] = useState('');
  const [regKeyError, setRegKeyError] = useState('');

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    fetchEntries();
    fetchSharedWithMe();
  }, []);

  async function handleRegisterPublicKey(e) {
    e.preventDefault();
    setRegKeyError(''); setRegKeySuccess('');
    if (!regKeyFile) { setRegKeyError('Učitaj public key fajl.'); return; }
    setRegKeyLoading(true);
    try {
      const publicKeyPem = await regKeyFile.text();
      const res = await fetch(`${BASE_URL}/api/password-manager/register-public-key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ publicKeyPem }),
      });
      if (res.ok) {
        setRegKeySuccess('Javni ključ uspešno registrovan!');
        setRegKeyFile(null);
        document.getElementById('reg-key-input').value = '';
      } else {
        const d = await res.json();
        setRegKeyError(d.error || 'Greška pri registraciji.');
      }
    } catch (err) {
      setRegKeyError('Greška: ' + err.message);
    }
    setRegKeyLoading(false);
  }

  async function fetchEntries() {
    try {
      const res = await fetch(`${BASE_URL}/api/password-manager`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setEntries(await res.json());
      else setError('Failed to load entries.');
    } catch {
      setError('Could not reach server.');
    }
  }

  async function fetchSharedWithMe() {
    try {
      const res = await fetch(`${BASE_URL}/api/password-manager/shared-with-me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setSharedWithMe(await res.json());
    } catch {}
  }

  async function handleSave(e) {
    e.preventDefault();
    setError(''); setSuccess('');
    if (!publicKeyFile) { setError('Please upload your public key (.pem) file to encrypt the password.'); return; }
    setLoading(true);
    try {
      const publicKeyPem = await publicKeyFile.text();
      const encryptedPassword = await encryptWithPublicKey(publicKeyPem, form.password);

      const res = await fetch(`${BASE_URL}/api/password-manager`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ siteName: form.siteName, username: form.username, encryptedPassword }),
      });

      if (res.ok) {
        await fetch(`${BASE_URL}/api/password-manager/register-public-key`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ publicKeyPem }),
        });
        setSuccess('Password entry saved successfully.');
        setForm({ siteName: '', username: '', password: '' });
        setPublicKeyFile(null);
        document.getElementById('pub-key-input').value = '';
        fetchEntries();
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to save entry.');
      }
    } catch (err) {
      setError('Encryption failed. Make sure the public key is in SPKI/PEM format: ' + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDecrypt(entry) {
    const fileInput = privateKeyRefs.current[entry.id];
    if (!fileInput || !fileInput.files[0]) {
      setError(`Select a private key file (.pem) for "${entry.siteName}" before decrypting.`);
      return;
    }
    setError('');
    try {
      const privateKeyPem = await fileInput.files[0].text();
      const plaintext = await decryptWithPrivateKey(privateKeyPem, entry.encryptedPassword);
      setDecryptedPasswords(prev => ({ ...prev, [entry.id]: plaintext }));
    } catch (err) {
      setError('Decryption failed. Make sure the private key is in PKCS#8/PEM format: ' + err.message);
    }
  }

  function handleHide(id) {
    setDecryptedPasswords(prev => { const c = { ...prev }; delete c[id]; return c; });
  }

  async function handleDelete(id) {
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/password-manager/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setEntries(prev => prev.filter(e => e.id !== id));
        handleHide(id);
      } else {
        setError('Failed to delete entry.');
      }
    } catch {
      setError('Could not reach server.');
    }
  }

  async function handleShare(e) {
    e.preventDefault();
    setShareError('');
    if (!sharePrivKeyFile) { setShareError('Select your private key to decrypt first.'); return; }
    if (!shareEmail.trim()) { setShareError('Enter recipient email.'); return; }
    setShareLoading(true);
    try {
      const pkRes = await fetch(`${BASE_URL}/api/password-manager/public-key?email=${encodeURIComponent(shareEmail)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!pkRes.ok) {
        const d = await pkRes.json();
        setShareError(d.error || 'Recipient has no registered public key.');
        setShareLoading(false);
        return;
      }
      const { publicKeyPem: recipientPubKey } = await pkRes.json();

      const myPrivKeyPem = await sharePrivKeyFile.text();
      const plaintext = await decryptWithPrivateKey(myPrivKeyPem, shareModal.encryptedPassword);

      const encryptedForRecipient = await encryptWithPublicKey(recipientPubKey, plaintext);

      const res = await fetch(`${BASE_URL}/api/password-manager/${shareModal.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ recipientEmail: shareEmail, encryptedPassword: encryptedForRecipient }),
      });
      const data = await res.json();
      if (res.ok) {
        setShareModal(null);
        setShareEmail('');
        setSharePrivKeyFile(null);
        setSuccess(`Password shared with ${shareEmail} successfully.`);
      } else {
        setShareError(data.error || 'Failed to share.');
      }
    } catch (err) {
      setShareError('Error: ' + err.message);
    } finally {
      setShareLoading(false);
    }
  }

  return (
    <div style={s.page}>
      <div style={s.container}>
        <div style={s.header}>
          <h2 style={s.title}>Password Manager</h2>
          <button style={s.backBtn} onClick={() => navigate('/login-success')}>← Back</button>
        </div>

        {error && <div style={s.error}>{error}</div>}
        {success && <div style={s.success}>{success}</div>}

        {/* Share Modal */}
        {shareModal && (
          <div style={s.overlay}>
            <div style={s.modal}>
              <h3 style={{ color: '#00aaff', margin: '0 0 16px' }}>Share "{shareModal.siteName}"</h3>
              {shareError && <div style={s.error}>{shareError}</div>}
              <form onSubmit={handleShare} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input
                  style={s.input}
                  type="email"
                  placeholder="Recipient email"
                  value={shareEmail}
                  onChange={e => setShareEmail(e.target.value)}
                  required
                  maxLength={255}
                />
                <label style={s.fileLabel}>
                  Your private key (to decrypt):
                  <input
                    type="file"
                    accept=".pem,.key"
                    style={s.fileInput}
                    onChange={e => setSharePrivKeyFile(e.target.files[0] || null)}
                    required
                  />
                </label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button style={shareLoading ? s.btnDisabled : s.btn} type="submit" disabled={shareLoading}>
                    {shareLoading ? 'Sharing...' : 'Share'}
                  </button>
                  <button style={s.btnCancel} type="button" onClick={() => { setShareModal(null); setShareError(''); setShareEmail(''); setSharePrivKeyFile(null); }}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Entry */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>Add New Entry</h3>
          <form onSubmit={handleSave} style={s.form}>
            <input style={s.input} placeholder="Site name" value={form.siteName}
              onChange={e => setForm({ ...form, siteName: e.target.value })} required maxLength={255} />
            <input style={s.input} placeholder="Username / email" value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })} required maxLength={255} />
            <input style={s.input} type="password" placeholder="Password to encrypt" value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })} required maxLength={256} />
            <div style={s.fileRow}>
              <label style={s.fileLabel}>
                Public Key:
                <input id="pub-key-input" type="file" accept=".pem,.pub,.key,.crt"
                  style={s.fileInput} onChange={e => setPublicKeyFile(e.target.files[0] || null)} required />
              </label>
              {publicKeyFile && <span style={s.fileName}>{publicKeyFile.name}</span>}
            </div>
            <button style={loading ? s.btnDisabled : s.btn} type="submit" disabled={loading}>
              {loading ? 'Encrypting...' : 'Encrypt & Save'}
            </button>
          </form>
        </div>

        {/* Registracija javnog ključa */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>Register Public Key</h3>
          <p style={s.hint}>Register your public key so other users can share passwords with you.</p>
          <form onSubmit={handleRegisterPublicKey}>
            <div style={s.fileRow}>
              <label style={s.fileLabel}>
                Public Key (.pem):
                <input id="reg-key-input" type="file" accept=".pem,.pub,.key"
                  style={s.fileInput} onChange={e => setRegKeyFile(e.target.files[0] || null)} />
              </label>
              {regKeyFile && <span style={s.fileName}>{regKeyFile.name}</span>}
            </div>
            <button style={regKeyLoading ? s.btnDisabled : s.btn} type="submit" disabled={regKeyLoading}>
              {regKeyLoading ? 'Registering...' : 'Register Public Key'}
            </button>
            {regKeySuccess && <p style={{ color: '#69ff69', marginTop: 8 }}>Public key registered successfully!</p>}
            {regKeyError && <p style={{ color: '#ff6b6b', marginTop: 8 }}>{regKeyError}</p>}
          </form>
        </div>

        {/* My Entries */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>Saved Passwords</h3>
          {entries.length === 0 && <p style={s.empty}>No entries saved yet.</p>}
          {entries.map(entry => (
            <div key={entry.id} style={s.entryCard}>
              <div style={s.entryTop}>
                <div>
                  <span style={s.siteName}>{entry.siteName}</span>
                  <span style={s.entryUsername}>{entry.username}</span>
                </div>
                <span style={s.date}>{new Date(entry.createdAt).toLocaleDateString()}</span>
              </div>

              {decryptedPasswords[entry.id] ? (
                <div style={s.decryptedRow}>
                  <span style={s.decryptedLabel}>Password:</span>
                  <code style={s.decryptedValue}>{decryptedPasswords[entry.id]}</code>
                  <button style={s.btnHide} onClick={() => handleHide(entry.id)}>Hide</button>
                </div>
              ) : (
                <div style={s.decryptRow}>
                  <label style={s.fileLabel}>
                    Private Key:
                    <input type="file" accept=".pem,.key" style={s.fileInput}
                      ref={el => (privateKeyRefs.current[entry.id] = el)} />
                  </label>
                  <button style={s.btnDecrypt} onClick={() => handleDecrypt(entry)}>Decrypt</button>
                </div>
              )}

              <div style={s.entryFooter}>
                <button style={s.btnShare} onClick={() => { setShareModal(entry); setShareError(''); }}>
                  Share
                </button>
                <button style={s.btnDelete} onClick={() => handleDelete(entry.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>

        {/* Shared with me */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>Shared With Me</h3>
          {sharedWithMe.length === 0 && <p style={s.empty}>No passwords shared with you yet.</p>}
          {sharedWithMe.map(share => (
            <div key={share.shareId} style={s.entryCard}>
              <div style={s.entryTop}>
                <div>
                  <span style={s.siteName}>{share.siteName}</span>
                  <span style={s.entryUsername}>{share.username}</span>
                </div>
                <span style={{ color: '#888', fontSize: 11 }}>from: {share.sharedByEmail}</span>
              </div>

              {decryptedPasswords['s' + share.shareId] ? (
                <div style={s.decryptedRow}>
                  <span style={s.decryptedLabel}>Password:</span>
                  <code style={s.decryptedValue}>{decryptedPasswords['s' + share.shareId]}</code>
                  <button style={s.btnHide} onClick={() => handleHide('s' + share.shareId)}>Hide</button>
                </div>
              ) : (
                <div style={s.decryptRow}>
                  <label style={s.fileLabel}>
                    Your Private Key:
                    <input type="file" accept=".pem,.key" style={s.fileInput}
                      ref={el => (privateKeyRefs.current['s' + share.shareId] = el)} />
                  </label>
                  <button style={s.btnDecrypt} onClick={async () => {
                    const fileInput = privateKeyRefs.current['s' + share.shareId];
                    if (!fileInput?.files[0]) { setError('Select your private key.'); return; }
                    setError('');
                    try {
                      const pem = await fileInput.files[0].text();
                      const plaintext = await decryptWithPrivateKey(pem, share.encryptedPassword);
                      setDecryptedPasswords(prev => ({ ...prev, ['s' + share.shareId]: plaintext }));
                    } catch (err) {
                      setError('Decryption failed: ' + err.message);
                    }
                  }}>Decrypt</button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* How to generate */}
        <div style={s.card}>
          <h3 style={s.cardTitle}>How to generate a key pair</h3>
          <pre style={s.codeBlock}>{`# Generate RSA private key
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out private.pem

# Extract public key
openssl rsa -pubout -in private.pem -out public.pem`}</pre>
          <p style={s.hint}>
            Use <strong>public.pem</strong> when saving a password, and <strong>private.pem</strong> when decrypting or sharing.
          </p>
        </div>
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: 'linear-gradient(135deg, #0a0a1a 0%, #0d1b3e 50%, #0a0a1a 100%)', display: 'flex', justifyContent: 'center', padding: '30px 16px' },
  container: { width: '100%', maxWidth: 680, fontFamily: 'sans-serif', color: '#e0e0e0' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { margin: 0, fontSize: 24, color: '#fff' },
  backBtn: { background: 'none', border: '1px solid rgba(0, 150, 255, 0.3)', color: '#bbb', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 13 },
  card: { background: 'rgba(10, 20, 50, 0.85)', border: '1px solid rgba(0, 150, 255, 0.15)', borderRadius: 12, padding: 24, marginBottom: 20, boxShadow: '0 2px 20px rgba(0, 100, 255, 0.1)' },
  cardTitle: { margin: '0 0 12px', fontSize: 17, color: '#00aaff' },
  hint: { color: '#888', fontSize: 13, marginBottom: 14, lineHeight: 1.5 },
  form: { display: 'flex', flexDirection: 'column', gap: 12 },
  input: { padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(0, 150, 255, 0.2)', background: 'rgba(0, 20, 60, 0.6)', color: '#eee', fontSize: 14, outline: 'none' },
  fileRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  fileLabel: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: '#999' },
  fileInput: { marginTop: 4, color: '#bbb', fontSize: 12 },
  fileName: { color: '#00aaff', fontSize: 12 },
  btn: { padding: '11px 0', background: 'linear-gradient(90deg, #0066cc, #00aaff)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, boxShadow: '0 2px 12px rgba(0, 150, 255, 0.3)' },
  btnDisabled: { padding: '11px 0', background: '#333', color: '#666', border: 'none', borderRadius: 8, cursor: 'not-allowed', fontWeight: 600, fontSize: 14 },
  btnCancel: { padding: '11px 16px', background: 'none', border: '1px solid rgba(255,255,255,0.2)', color: '#aaa', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14 },
  error: { background: 'rgba(60, 10, 10, 0.8)', color: '#ff7070', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, border: '1px solid rgba(255, 70, 70, 0.2)' },
  success: { background: 'rgba(10, 40, 20, 0.8)', color: '#70ff70', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, border: '1px solid rgba(70, 255, 70, 0.2)' },
  empty: { color: '#555', fontStyle: 'italic', textAlign: 'center', padding: '16px 0' },
  entryCard: { background: 'rgba(5, 15, 40, 0.8)', border: '1px solid rgba(0, 150, 255, 0.1)', borderRadius: 10, padding: 16, marginBottom: 12 },
  entryTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  siteName: { fontWeight: 700, fontSize: 15, color: '#fff', marginRight: 10 },
  entryUsername: { color: '#aaa', fontSize: 13 },
  date: { color: '#555', fontSize: 11 },
  decryptRow: { display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' },
  btnDecrypt: { padding: '7px 14px', background: 'linear-gradient(90deg, #0066cc, #00aaff)', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 12, whiteSpace: 'nowrap' },
  decryptedRow: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  decryptedLabel: { color: '#888', fontSize: 13 },
  decryptedValue: { background: 'rgba(0, 30, 60, 0.8)', color: '#00ddff', padding: '4px 10px', borderRadius: 5, fontFamily: 'monospace', fontSize: 14, wordBreak: 'break-all', border: '1px solid rgba(0, 200, 255, 0.2)' },
  btnHide: { padding: '5px 10px', background: 'none', border: '1px solid rgba(0, 150, 255, 0.3)', color: '#aaa', borderRadius: 5, cursor: 'pointer', fontSize: 12 },
  entryFooter: { marginTop: 10, display: 'flex', justifyContent: 'flex-end', gap: 8 },
  btnShare: { padding: '5px 12px', background: 'rgba(0, 60, 120, 0.6)', color: '#00aaff', border: '1px solid rgba(0, 150, 255, 0.3)', borderRadius: 5, cursor: 'pointer', fontSize: 12 },
  btnDelete: { padding: '5px 12px', background: 'rgba(60, 10, 10, 0.6)', color: '#ff7070', border: '1px solid rgba(255, 70, 70, 0.2)', borderRadius: 5, cursor: 'pointer', fontSize: 12 },
  codeBlock: { background: 'rgba(0, 10, 30, 0.8)', color: '#00ddff', padding: 14, borderRadius: 8, fontSize: 12, overflowX: 'auto', lineHeight: 1.7, border: '1px solid rgba(0, 150, 255, 0.1)' },
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  modal: { background: '#0d1b3e', border: '1px solid rgba(0, 150, 255, 0.3)', borderRadius: 12, padding: 32, width: '100%', maxWidth: 420, color: '#eee' },
};
