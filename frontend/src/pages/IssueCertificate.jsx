import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'http://localhost:8083';

const KEY_USAGES = [
  { value: 'DIGITAL_SIGNATURE', label: 'Digital Signature' },
  { value: 'NON_REPUDIATION',   label: 'Non Repudiation' },
  { value: 'KEY_ENCIPHERMENT',  label: 'Key Encipherment' },
  { value: 'DATA_ENCIPHERMENT', label: 'Data Encipherment' },
  { value: 'KEY_CERT_SIGN',     label: 'Key Cert Sign' },
  { value: 'CRL_SIGN',          label: 'CRL Sign' },
  { value: 'KEY_AGREEMENT',     label: 'Key Agreement' },
];

const EXT_KEY_USAGES = [
  { value: 'SERVER_AUTH',      label: 'Server Authentication' },
  { value: 'CLIENT_AUTH',      label: 'Client Authentication' },
  { value: 'EMAIL_PROTECTION', label: 'Email Protection' },
  { value: 'CODE_SIGNING',     label: 'Code Signing' },
];

const STEPS = ['Tip i Issuer', 'Podaci vlasnika', 'Period važenja', 'Ekstenzije', 'Pregled'];

const today = new Date().toISOString().split('T')[0];

export default function IssueCertificate() {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');
  const userRole = localStorage.getItem('userRole');
  const isAdmin = userRole === 'ADMIN';

  const [step, setStep] = useState(0);
  const [caCerts, setCaCerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [emailSentTo, setEmailSentTo] = useState('');

  const [form, setForm] = useState({
    certificateType: 'INTERMEDIATE',
    issuerSerialNumber: '',
    commonName: '',
    organization: '',
    organizationalUnit: '',
    country: '',
    state: '',
    locality: '',
    email: '',
    uid: '',
    surname: '',
    givenName: '',
    validFrom: today,
    validTo: '',
    ownerEmail: '',
    isCA: true,
    pathLengthConstraint: '',
    keyUsages: ['KEY_CERT_SIGN', 'CRL_SIGN', 'DIGITAL_SIGNATURE'],
    extendedKeyUsages: [],
    sanInput: '',
    subjectAlternativeNames: [],
  });

  useEffect(() => {
    if (!token) { navigate('/'); return; }
    fetchCaCerts();
  }, []);

  async function fetchCaCerts() {
    try {
      const res = await fetch(`${BASE_URL}/api/certificates/ca`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setCaCerts(await res.json());
    } catch { /* ignore */ }
  }

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }));
    setError('');
  }

  // When type changes, reset issuer and apply defaults
  function onTypeChange(type) {
    const isEE = type === 'END_ENTITY';
    setForm(f => ({
      ...f,
      certificateType: type,
      issuerSerialNumber: type === 'ROOT' ? '' : f.issuerSerialNumber,
      isCA: isEE ? false : (type === 'ROOT' ? true : f.isCA),
      keyUsages: isEE
        ? ['DIGITAL_SIGNATURE', 'KEY_ENCIPHERMENT']
        : type === 'ROOT'
          ? ['KEY_CERT_SIGN', 'CRL_SIGN']
          : ['KEY_CERT_SIGN', 'CRL_SIGN', 'DIGITAL_SIGNATURE'],
    }));
    setError('');
  }

  // Issuer's validTo for date constraint
  const selectedIssuer = caCerts.find(c => c.serialNumber === form.issuerSerialNumber);
  const issuerMaxDate = selectedIssuer
    ? selectedIssuer.validTo.split('T')[0]
    : undefined;

  function toggleKU(val) {
    set('keyUsages', form.keyUsages.includes(val)
      ? form.keyUsages.filter(v => v !== val)
      : [...form.keyUsages, val]);
  }

  function toggleEKU(val) {
    set('extendedKeyUsages', form.extendedKeyUsages.includes(val)
      ? form.extendedKeyUsages.filter(v => v !== val)
      : [...form.extendedKeyUsages, val]);
  }

  function addSan() {
    const v = form.sanInput.trim();
    if (!v) return;
    if (!v.startsWith('dns:') && !v.startsWith('ip:')
        && !v.startsWith('email:') && !v.startsWith('uri:')) {
      setError('SAN mora početi sa dns:, ip:, email: ili uri:');
      return;
    }
    set('subjectAlternativeNames', [...form.subjectAlternativeNames, v]);
    set('sanInput', '');
  }

  function removeSan(i) {
    set('subjectAlternativeNames', form.subjectAlternativeNames.filter((_, idx) => idx !== i));
  }

  // Validation per step
  function validateStep() {
    if (step === 0) {
      if (!form.certificateType) return 'Odaberi tip sertifikata.';
      if (form.certificateType !== 'ROOT' && !form.issuerSerialNumber)
        return 'Odaberi issuer CA sertifikat.';
      if (form.certificateType === 'END_ENTITY' && !form.ownerEmail.trim())
        return 'Email korisnika je obavezan za End Entity sertifikat.';
    }
    if (step === 1) {
      if (!form.commonName.trim()) return 'Common Name (CN) je obavezan.';
    }
    if (step === 2) {
      if (!form.validFrom) return 'Datum početka je obavezan.';
      if (!form.validTo)   return 'Datum kraja je obavezan.';
      if (form.validTo <= form.validFrom) return 'Datum kraja mora biti posle datuma početka.';
      if (issuerMaxDate && form.validTo > issuerMaxDate)
        return `Datum kraja ne sme biti posle isteka issuera (${issuerMaxDate}).`;
    }
    return null;
  }

  function nextStep() {
    const err = validateStep();
    if (err) { setError(err); return; }
    setError('');
    setStep(s => s + 1);
  }

  function prevStep() {
    setError('');
    setStep(s => s - 1);
  }

  async function handleSubmit() {
    setError('');
    setLoading(true);

    const payload = {
      certificateType: form.certificateType,
      commonName: form.commonName,
      organization: form.organization || undefined,
      organizationalUnit: form.organizationalUnit || undefined,
      country: form.country || undefined,
      state: form.state || undefined,
      locality: form.locality || undefined,
      email: form.email || undefined,
      uid: form.uid || undefined,
      surname: form.surname || undefined,
      givenName: form.givenName || undefined,
      validFrom: form.validFrom,
      validTo: form.validTo,
      issuerSerialNumber: form.certificateType !== 'ROOT' ? form.issuerSerialNumber : undefined,
      ownerEmail: form.ownerEmail || undefined,
      isCA: form.certificateType === 'END_ENTITY' ? false : form.isCA,
      pathLengthConstraint: form.isCA && form.pathLengthConstraint !== ''
        ? parseInt(form.pathLengthConstraint) : undefined,
      keyUsages: form.keyUsages.length > 0 ? form.keyUsages : undefined,
      extendedKeyUsages: form.extendedKeyUsages.length > 0 ? form.extendedKeyUsages : undefined,
      subjectAlternativeNames: form.subjectAlternativeNames.length > 0
        ? form.subjectAlternativeNames : undefined,
    };

    try {
      const res = await fetch(`${BASE_URL}/api/certificates/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(`Sertifikat "${data.certificate.commonName}" uspešno kreiran!`);
        if (form.certificateType === 'END_ENTITY') setEmailSentTo(form.ownerEmail);
        setStep(5); // done screen
      } else {
        setError(data.error || 'Greška pri kreiranju sertifikata.');
      }
    } catch {
      setError('Greška pri komunikaciji sa serverom.');
    }
    setLoading(false);
  }

  const backPath = isAdmin ? '/admin' : '/login-success';

  return (
    <div style={s.page}>
      <div style={s.card}>
        <button onClick={() => navigate(backPath)} style={s.backBtn}>← Nazad</button>
        <h1 style={s.title}>Izdaj Sertifikat</h1>

        {step < 5 && <Stepper steps={STEPS} current={step} />}

        <hr style={s.hr} />

        {/* ── STEP 0: Tip i Issuer ── */}
        {step === 0 && (
          <div>
            <Field label="Tip sertifikata *">
              <select value={form.certificateType} onChange={e => onTypeChange(e.target.value)} style={s.input}>
                {isAdmin && <option value="ROOT">ROOT — samopotpisani</option>}
                <option value="INTERMEDIATE">INTERMEDIATE — CA sertifikat</option>
                <option value="END_ENTITY">END_ENTITY — krajnji korisnik</option>
              </select>
            </Field>

            {form.certificateType === 'END_ENTITY' && (
              <div style={s.infoBox}>
                End-entity sertifikat — BasicConstraints CA=false se automatski primenjuje.
                Privatni ključ i sertifikat biće poslati na email korisnika kao .p12 fajl.
              </div>
            )}

            {form.certificateType === 'END_ENTITY' && (
              <Field label="Email korisnika *">
                <input value={form.ownerEmail} onChange={e => set('ownerEmail', e.target.value)}
                  style={s.input} type="email" placeholder="korisnik@example.com" autoFocus />
              </Field>
            )}

            {form.certificateType !== 'ROOT' && (
              <Field label="Issuer (CA sertifikat koji potpisuje) *">
                {caCerts.length === 0
                  ? <p style={{ color: '#c62828', fontSize: 13 }}>Nema dostupnih CA sertifikata.</p>
                  : (
                    <select
                      value={form.issuerSerialNumber}
                      onChange={e => set('issuerSerialNumber', e.target.value)}
                      style={s.input}
                    >
                      <option value="">-- Odaberi issuer --</option>
                      {caCerts.map(ca => (
                        <option key={ca.serialNumber} value={ca.serialNumber}>
                          {ca.commonName} [{ca.certificateType}] — važi do {ca.validTo?.split('T')[0]}
                        </option>
                      ))}
                    </select>
                  )
                }
                {selectedIssuer && (
                  <p style={s.hint}>
                    Datum kraja sertifikata ne sme biti posle <strong>{issuerMaxDate}</strong>
                  </p>
                )}
              </Field>
            )}

            {isAdmin && form.certificateType !== 'END_ENTITY' && (
              <Field label="Dodeli korisniku (opciono, samo admin)">
                <input value={form.ownerEmail} onChange={e => set('ownerEmail', e.target.value)}
                  style={s.input} type="email" placeholder="causer@example.com" />
              </Field>
            )}
          </div>
        )}

        {/* ── STEP 1: X500Name ── */}
        {step === 1 && (
          <div>
            <Field label="Common Name (CN) *">
              <input value={form.commonName} onChange={e => set('commonName', e.target.value)}
                style={s.input} placeholder="npr. My Root CA" autoFocus />
            </Field>
            <Field label="Organization (O)">
              <input value={form.organization} onChange={e => set('organization', e.target.value)}
                style={s.input} placeholder="My Company" />
            </Field>
            <Field label="Organizational Unit (OU)">
              <input value={form.organizationalUnit} onChange={e => set('organizationalUnit', e.target.value)}
                style={s.input} placeholder="IT Department" />
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 12 }}>
              <Field label="Country (C)">
                <input value={form.country} onChange={e => set('country', e.target.value)}
                  style={s.input} maxLength={2} placeholder="RS" />
              </Field>
              <Field label="State (ST)">
                <input value={form.state} onChange={e => set('state', e.target.value)}
                  style={s.input} placeholder="Vojvodina" />
              </Field>
            </div>
            <Field label="Locality (L)">
              <input value={form.locality} onChange={e => set('locality', e.target.value)}
                style={s.input} placeholder="Novi Sad" />
            </Field>
            <Field label="Email (E)">
              <input value={form.email} onChange={e => set('email', e.target.value)}
                style={s.input} type="email" placeholder="admin@example.com" />
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Given Name">
                <input value={form.givenName} onChange={e => set('givenName', e.target.value)}
                  style={s.input} />
              </Field>
              <Field label="Surname">
                <input value={form.surname} onChange={e => set('surname', e.target.value)}
                  style={s.input} />
              </Field>
            </div>
            <Field label="UID">
              <input value={form.uid} onChange={e => set('uid', e.target.value)}
                style={s.input} placeholder="opciono" />
            </Field>
          </div>
        )}

        {/* ── STEP 2: Period važenja ── */}
        {step === 2 && (
          <div>
            <Field label="Važi od *">
              <input value={form.validFrom} onChange={e => set('validFrom', e.target.value)}
                type="date" style={s.input} min={today}
                max={issuerMaxDate} />
            </Field>
            <Field label="Važi do *">
              <input
                value={form.validTo}
                onChange={e => set('validTo', e.target.value)}
                type="date"
                style={s.input}
                min={form.validFrom || today}
                max={issuerMaxDate}
              />
            </Field>
            {issuerMaxDate && (
              <p style={s.hint}>
                Maksimalni dozvoljen datum: <strong>{issuerMaxDate}</strong> (istek issuera)
              </p>
            )}
          </div>
        )}

        {/* ── STEP 3: Ekstenzije ── */}
        {step === 3 && (
          <div>
            {/* BasicConstraints */}
            {form.certificateType === 'END_ENTITY' ? (
              <div style={s.infoBox}>BasicConstraints: CA=false (automatski za END_ENTITY)</div>
            ) : (
              <div style={s.extBlock}>
                <label style={s.extTitle}>BasicConstraints</label>
                <label style={{ ...s.checkRow, opacity: 0.6, cursor: 'not-allowed' }}>
                  <input type="checkbox" checked={true} disabled />
                  <span style={{ marginLeft: 8 }}>CA = true (obavezno za {form.certificateType})</span>
                </label>
                <Field label="Path Length Constraint (-1 = neograničeno)">
                  <input value={form.pathLengthConstraint}
                    onChange={e => set('pathLengthConstraint', e.target.value)}
                    type="number" min="-1" style={{ ...s.input, maxWidth: 100 }} placeholder="-1" />
                </Field>
              </div>
            )}

            <div style={s.extBlock}>
              <label style={s.extTitle}>Key Usage</label>
              <div style={s.checkGrid}>
                {KEY_USAGES.map(ku => (
                  <label key={ku.value} style={s.checkRow}>
                    <input type="checkbox" checked={form.keyUsages.includes(ku.value)}
                      onChange={() => toggleKU(ku.value)} />
                    <span style={{ marginLeft: 6, fontSize: 13 }}>{ku.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div style={s.extBlock}>
              <label style={s.extTitle}>Extended Key Usage</label>
              <div style={s.checkGrid}>
                {EXT_KEY_USAGES.map(eku => (
                  <label key={eku.value} style={s.checkRow}>
                    <input type="checkbox" checked={form.extendedKeyUsages.includes(eku.value)}
                      onChange={() => toggleEKU(eku.value)} />
                    <span style={{ marginLeft: 6, fontSize: 13 }}>{eku.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div style={s.extBlock}>
              <label style={s.extTitle}>Subject Alternative Names (SANs)</label>
              <p style={{ fontSize: 12, color: '#777', margin: '2px 0 6px' }}>
                Formati: dns:example.com &nbsp;|&nbsp; ip:192.168.1.1 &nbsp;|&nbsp; email:a@b.com
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={form.sanInput} onChange={e => set('sanInput', e.target.value)}
                  style={{ ...s.input, flex: 1 }} placeholder="dns:example.com"
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSan())} />
                <button type="button" onClick={addSan} style={s.smallBtn}>Dodaj</button>
              </div>
              <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {form.subjectAlternativeNames.map((san, i) => (
                  <span key={i} style={s.tag}>
                    {san}
                    <button type="button" onClick={() => removeSan(i)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c62828', marginLeft: 4, padding: 0 }}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 4: Pregled ── */}
        {step === 4 && (
          <div>
            <h3 style={{ margin: '0 0 14px', color: '#1a1a2e' }}>Pregled pre potvrde</h3>
            <ReviewRow label="Tip" value={form.certificateType} />
            {form.certificateType !== 'ROOT' && (
              <ReviewRow label="Issuer"
                value={selectedIssuer ? `${selectedIssuer.commonName} (${selectedIssuer.serialNumber})` : form.issuerSerialNumber} />
            )}
            <ReviewRow label="Common Name" value={form.commonName} />
            {form.organization && <ReviewRow label="Organization" value={form.organization} />}
            {form.country && <ReviewRow label="Country" value={form.country} />}
            {form.email && <ReviewRow label="Email" value={form.email} />}
            <ReviewRow label="Važi od" value={form.validFrom} />
            <ReviewRow label="Važi do" value={form.validTo} />
            <ReviewRow label="CA"
              value={form.certificateType === 'END_ENTITY' ? 'false (END_ENTITY)' : String(form.isCA)} />
            {form.keyUsages.length > 0 && (
              <ReviewRow label="Key Usage" value={form.keyUsages.join(', ')} />
            )}
            {form.extendedKeyUsages.length > 0 && (
              <ReviewRow label="Extended Key Usage" value={form.extendedKeyUsages.join(', ')} />
            )}
            {form.subjectAlternativeNames.length > 0 && (
              <ReviewRow label="SANs" value={form.subjectAlternativeNames.join(', ')} />
            )}
            {form.ownerEmail && <ReviewRow label="Dodeli korisniku" value={form.ownerEmail} />}
          </div>
        )}

        {/* ── DONE ── */}
        {step === 5 && (
          <div>
            <p style={{ color: '#2e7d32', fontWeight: 'bold', fontSize: 15 }}>{success}</p>
            {emailSentTo && (
              <div style={s.emailBox}>
                <p style={{ margin: '0 0 6px', fontWeight: 'bold', color: '#1a3c5e' }}>
                  Privatni ključ poslat na email
                </p>
                <p style={{ margin: 0, fontSize: 13, color: '#333' }}>
                  Sertifikat i privatni ključ su poslati na{' '}
                  <strong>{emailSentTo}</strong> kao .p12 fajl.
                </p>
                <p style={{ margin: '8px 0 0', fontSize: 12, color: '#555' }}>
                  Korisnik može izvući privatni ključ komandom:<br />
                  <code style={{ background: '#e8f4fd', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>
                    openssl pkcs12 -in prilog.p12 -nocerts -nodes -out private.key
                  </code>
                </p>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button onClick={() => navigate('/certificates')} style={s.primaryBtn}>
                Pogledaj sertifikate
              </button>
              <button onClick={() => { setStep(0); setSuccess(''); setEmailSentTo(''); setForm(f => ({ ...f, commonName: '', validTo: '', ownerEmail: '' })); }} style={s.smallBtn}>
                Novi sertifikat
              </button>
            </div>
          </div>
        )}

        {/* Navigation */}
        {step < 5 && (
          <>
            {error && <p style={s.err}>{error}</p>}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
              <button onClick={prevStep} disabled={step === 0} style={step === 0 ? s.disabledBtn : s.navBtnSecondary}>
                ← Nazad
              </button>
              {step < 4
                ? <button onClick={nextStep} style={s.primaryBtn}>Dalje →</button>
                : <button onClick={handleSubmit} disabled={loading} style={s.primaryBtn}>
                    {loading ? 'Kreiranje...' : 'Izdaj sertifikat'}
                  </button>
              }
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Stepper({ steps, current }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', margin: '12px 0 0' }}>
      {steps.map((label, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', flex: i < steps.length - 1 ? 1 : 0 }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0,
            background: i < current ? '#2e7d32' : i === current ? '#1a1a2e' : '#e0e0e0',
            color: i <= current ? 'white' : '#888',
          }}>
            {i < current ? '✓' : i + 1}
          </div>
          <span style={{ fontSize: 11, color: i === current ? '#1a1a2e' : '#aaa',
            fontWeight: i === current ? 600 : 400, marginLeft: 4, whiteSpace: 'nowrap' }}>
            {label}
          </span>
          {i < steps.length - 1 && (
            <div style={{ flex: 1, height: 2, background: i < current ? '#2e7d32' : '#e0e0e0', margin: '0 8px' }} />
          )}
        </div>
      ))}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontSize: 13, color: '#555', display: 'block', marginBottom: 4 }}>{label}</label>
      {children}
    </div>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div style={{ display: 'flex', gap: 12, padding: '7px 0', borderBottom: '1px solid #f0f0f0' }}>
      <span style={{ fontSize: 13, color: '#888', minWidth: 130 }}>{label}</span>
      <span style={{ fontSize: 13, color: '#1a1a2e', fontWeight: 500, wordBreak: 'break-all' }}>{value}</span>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '30px 20px' },
  card: { background: 'rgba(255,255,255,0.97)', borderRadius: 16, padding: '32px 40px', maxWidth: 580, width: '100%', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' },
  title: { margin: '6px 0 16px', color: '#1a1a2e', fontSize: 22 },
  backBtn: { padding: '6px 14px', fontSize: 13, cursor: 'pointer', background: 'none', color: '#555', border: '1px solid #ddd', borderRadius: 6 },
  hr: { border: 'none', borderTop: '1px solid #e0e0e0', margin: '18px 0' },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #ccc', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' },
  hint: { fontSize: 12, color: '#1565c0', margin: '4px 0 0', background: '#e3f2fd', padding: '5px 10px', borderRadius: 4 },
  infoBox: { background: '#fff8e1', border: '1px solid #ffe082', borderRadius: 6, padding: '8px 12px', fontSize: 13, color: '#5d4037', marginBottom: 14 },
  extBlock: { marginBottom: 18 },
  extTitle: { fontSize: 13, fontWeight: 600, color: '#333', display: 'block', marginBottom: 8 },
  checkGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' },
  checkRow: { display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 13 },
  tag: { display: 'inline-flex', alignItems: 'center', background: '#e3f2fd', color: '#1565c0', borderRadius: 12, padding: '3px 10px', fontSize: 12 },
  smallBtn: { padding: '7px 16px', fontSize: 13, cursor: 'pointer', background: '#555', color: 'white', border: 'none', borderRadius: 6 },
  primaryBtn: { padding: '9px 22px', fontSize: 14, cursor: 'pointer', background: '#1a1a2e', color: 'white', border: 'none', borderRadius: 6, fontWeight: 600 },
  navBtnSecondary: { padding: '9px 22px', fontSize: 14, cursor: 'pointer', background: 'none', color: '#333', border: '1px solid #ccc', borderRadius: 6 },
  disabledBtn: { padding: '9px 22px', fontSize: 14, cursor: 'not-allowed', background: 'none', color: '#ccc', border: '1px solid #eee', borderRadius: 6 },
  err: { color: '#c62828', fontSize: 13, marginTop: 10, background: '#ffebee', padding: '7px 12px', borderRadius: 6 },
  emailBox: { background: '#e8f4fd', border: '1px solid #90caf9', borderRadius: 8, padding: '14px 16px', marginTop: 12 },
};
