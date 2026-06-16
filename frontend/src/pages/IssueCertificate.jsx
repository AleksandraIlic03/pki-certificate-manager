import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const BASE_URL = 'https://localhost:8443';

const selectStyles = `
  select option {
    background-color: #555;
    color: #ffffff;
    font-weight: 500;
  }
  select option:checked {
    background-color: #777;
    color: #ffffff;
    font-weight: 500;
  }
`;

if (typeof document !== 'undefined' && !document.getElementById('selectStyles')) {
  const style = document.createElement('style');
  style.id = 'selectStyles';
  style.textContent = selectStyles;
  document.head.appendChild(style);
}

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
  const [orgAutoFilled, setOrgAutoFilled] = useState(false);
  const ownerEmailTimer = useRef(null);

  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [cnRegexError, setCnRegexError] = useState('');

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

  async function fetchTemplatesForIssuer(issuerSerial) {
    if (!issuerSerial) { setTemplates([]); setSelectedTemplateId(''); return; }
    try {
      const res = await fetch(
        `${BASE_URL}/api/templates/by-issuer?issuerSerial=${encodeURIComponent(issuerSerial)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setTemplates(data);
        setSelectedTemplateId('');
      }
    } catch { setTemplates([]); }
  }

  function applyTemplate(templateId) {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const t = templates.find(x => String(x.id) === String(templateId));
    if (!t) return;
    setForm(f => ({
      ...f,
      keyUsages: t.keyUsages?.length > 0 ? t.keyUsages : f.keyUsages,
      extendedKeyUsages: t.extendedKeyUsages?.length > 0 ? t.extendedKeyUsages : f.extendedKeyUsages,
      ...(t.maxTtlDays ? {
        validTo: (() => {
          const d = new Date(f.validFrom || today);
          d.setDate(d.getDate() + t.maxTtlDays);
          return d.toISOString().split('T')[0];
        })()
      } : {}),
    }));
  }

  function validateCnAgainstTemplate(cn) {
    if (!selectedTemplateId) { setCnRegexError(''); return; }
    const t = templates.find(x => String(x.id) === String(selectedTemplateId));
    if (!t?.cnRegex) { setCnRegexError(''); return; }
    try {
      const rx = new RegExp(t.cnRegex);
      setCnRegexError(rx.test(cn) ? '' : `CN ne odgovara šablonu: ${t.cnRegex}`);
    } catch { setCnRegexError(''); }
  }

  function handleOwnerEmailChange(email) {
    set('ownerEmail', email);
    setOrgAutoFilled(false);
    if (ownerEmailTimer.current) clearTimeout(ownerEmailTimer.current);
    if (email) {
      ownerEmailTimer.current = setTimeout(() => fetchOwnerOrg(email), 400);
    }
  }

  async function fetchOwnerOrg(email) {
    if (!email || !email.includes('@')) return;
    try {
      const res = await fetch(`${BASE_URL}/api/certificates/owner-org?email=${encodeURIComponent(email)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.role === 'CA_USER' && data.organization) {
        setForm(f => ({ ...f, organization: data.organization }));
        setOrgAutoFilled(true);
      }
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
    if (type === 'ROOT') { setTemplates([]); setSelectedTemplateId(''); }
    setError('');
  }

  function onIssuerChange(serial) {
    set('issuerSerialNumber', serial);
    fetchTemplatesForIssuer(serial);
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
      if (cnRegexError) return cnRegexError;
      if (form.country && form.country.length !== 2) return 'Country mora biti tačno 2 slova (ISO kod, npr. RS, US, DE).';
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
      templateId: selectedTemplateId ? parseInt(selectedTemplateId) : undefined,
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
              <select value={form.certificateType} onChange={e => onTypeChange(e.target.value)} style={s.select}>
                {isAdmin && <option value="ROOT">ROOT</option>}
                <option value="INTERMEDIATE">INTERMEDIATE</option>
                <option value="END_ENTITY">END_ENTITY</option>
              </select>
            </Field>

            

            {form.certificateType === 'END_ENTITY' && (
              <Field label="Email korisnika *">
                <input value={form.ownerEmail}
                  onChange={e => handleOwnerEmailChange(e.target.value)}
                  onBlur={e => fetchOwnerOrg(e.target.value)}
                  style={s.input} type="email" placeholder="korisnik@example.com" autoFocus />
              </Field>
            )}

            {form.certificateType !== 'ROOT' && (
              <Field label="Issuer (CA sertifikat koji potpisuje) *">
                {caCerts.length === 0
                  ? <p style={{ color: '#ff6b6b', fontSize: 13 }}>Nema dostupnih CA sertifikata.</p>
                  : (
                    <select
                      value={form.issuerSerialNumber}
                      onChange={e => onIssuerChange(e.target.value)}
                      style={s.select}
                    >
                      <option value="">-- Odaberi issuer --</option>
                      {caCerts.map(ca => (
                        <option key={ca.serialNumber} value={ca.serialNumber}>
                          {ca.commonName} [{ca.certificateType}]
                        </option>
                      ))}
                    </select>
                  )
                }
              </Field>
            )}

            {form.certificateType !== 'ROOT' && form.issuerSerialNumber && templates.length > 0 && (
              <Field label="Šablon (opciono — automatski popunjava ekstenzije)">
                <select
                  value={selectedTemplateId}
                  onChange={e => applyTemplate(e.target.value)}
                  style={s.select}
                >
                  <option value="">-- Bez šablona --</option>
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}{t.cnRegex ? ` [CN: ${t.cnRegex}]` : ''}{t.maxTtlDays ? ` max ${t.maxTtlDays}d` : ''}
                    </option>
                  ))}
                </select>
                {selectedTemplateId && (
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', margin: '4px 0 0' }}>
                    Šablon primjenjen — ekstenzije i period su automatski popunjeni.
                  </p>
                )}
              </Field>
            )}

            {isAdmin && form.certificateType !== 'END_ENTITY' && (
              <Field label="Dodeli korisniku (opciono, samo admin)">
                <input value={form.ownerEmail}
                  onChange={e => handleOwnerEmailChange(e.target.value)}
                  onBlur={e => fetchOwnerOrg(e.target.value)}
                  style={s.input} type="email" placeholder="causer@example.com" />
              </Field>
            )}
          </div>
        )}

        {/* ── STEP 1: X500Name ── */}
        {step === 1 && (
          <div>
            <Field label="Common Name (CN) *">
              <input value={form.commonName}
                onChange={e => { set('commonName', e.target.value); validateCnAgainstTemplate(e.target.value); }}
                style={{ ...s.input, borderColor: cnRegexError ? 'rgba(255,100,100,0.7)' : undefined }}
                placeholder="npr. My Root CA" autoFocus />
              {cnRegexError && <p style={{ fontSize: 12, color: '#ff6b6b', margin: '4px 0 0' }}>{cnRegexError}</p>}
              {selectedTemplateId && !cnRegexError && form.commonName && (
                <p style={{ fontSize: 12, color: '#69ff69', margin: '4px 0 0' }}>CN odgovara šablonu.</p>
              )}
            </Field>
            <Field label={orgAutoFilled ? 'Organization (O) — automatski popunjeno iz profila korisnika' : 'Organization (O)'}>
              <input value={form.organization}
                onChange={e => { set('organization', e.target.value); setOrgAutoFilled(false); }}
                style={{ ...s.input, borderColor: orgAutoFilled ? 'rgba(76, 175, 80, 0.6)' : undefined }}
                placeholder="My Company" />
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
                Dozvoljen do <strong>{issuerMaxDate}</strong>
              </p>
            )}
          </div>
        )}

        {/* ── STEP 3: Ekstenzije ── */}
        {step === 3 && (
          <div>
            {/* Automatske ekstenzije — pregled */}
            <div style={s.infoBox}>
              <strong>Automatski postavljene ekstenzije:</strong>
              <div style={{ marginTop: 8, fontSize: 12, lineHeight: 2 }}>
                <span style={s.extBadge}>
                  BasicConstraints: CA={form.certificateType === 'END_ENTITY' ? 'false' : 'true'}
                </span>
                <br />
                <span style={s.extBadge}>SKI — Subject Key Identifier</span>
                <br />
                {form.certificateType !== 'ROOT' && (
                  <span style={s.extBadge}>AKI — Authority Key Identifier</span>
                )}
              </div>
            </div>

            {form.certificateType !== 'END_ENTITY' && (
              <div style={s.extBlock}>
                <Field label="Path Length Constraint (-1 = neograničeno)">
                  <input
                    value={form.certificateType === 'ROOT' ? '-1' : form.pathLengthConstraint}
                    onChange={e => set('pathLengthConstraint', e.target.value)}
                    type="number"
                    min="-1"
                    disabled={form.certificateType === 'ROOT'}
                    style={{ ...s.input, maxWidth: 100, opacity: form.certificateType === 'ROOT' ? 0.5 : 1, cursor: form.certificateType === 'ROOT' ? 'not-allowed' : 'auto' }}
                    placeholder="-1"
                  />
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
            <h3 style={{ margin: '0 0 14px', color: '#fff' }}>Pregled pre potvrde</h3>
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
            <p style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>{success}</p>
            {emailSentTo && (
              <div style={s.emailBox}>
                <p style={{ margin: '0 0 6px', fontWeight: 'bold', color: '#fff' }}>
                  Privatni ključ poslat na email
                </p>
                <p style={{ margin: 0, fontSize: 13, color: 'rgba(255, 255, 255, 0.9)' }}>
                  Sertifikat i privatni ključ su poslati na{' '}
                  <strong>{emailSentTo}</strong> kao .p12 fajl.
                </p>
                <p style={{ margin: '8px 0 0', fontSize: 12, color: 'rgba(255, 255, 255, 0.8)' }}>
                  Korisnik može izvući privatni ključ komandom:<br />
                  <code style={{ background: 'rgba(255, 255, 255, .1)', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>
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
            background: i < current ? '#1b5e20' : i === current ? '#fff' : 'rgba(255, 255, 255, .1)',
            color: i < current ? '#fff' : i === current ? '#333' : 'rgba(255, 255, 255, 0.5)',
          }}>
            {i < current ? '✓' : i + 1}
          </div>
          <span style={{ fontSize: 11, color: i === current ? '#fff' : 'rgba(255, 255, 255, 0.6)',
            fontWeight: i === current ? 600 : 400, marginLeft: 4, whiteSpace: 'nowrap' }}>
            {label}
          </span>
          {i < steps.length - 1 && (
            <div style={{ flex: 1, height: 2, background: i < current ? '#1b5e20' : 'rgba(255, 255, 255, .1)', margin: '0 8px' }} />
          )}
        </div>
      ))}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontSize: 13, color: 'rgba(255, 255, 255, 0.8)', display: 'block', marginBottom: 4 }}>{label}</label>
      {children}
    </div>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div style={{ display: 'flex', gap: 12, padding: '7px 0', borderBottom: '1px solid rgba(255, 255, 255, .1)' }}>
      <span style={{ fontSize: 13, color: 'rgba(255, 255, 255, 0.6)', minWidth: 130 }}>{label}</span>
      <span style={{ fontSize: 13, color: '#fff', fontWeight: 500, wordBreak: 'break-all' }}>{value}</span>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '30px 20px', background: 'url(/background.jpg) no-repeat', backgroundSize: 'cover', backgroundPosition: 'center', fontFamily: "'Poppins', sans-serif" },
  card: { background: 'transparent', border: '2px solid rgba(255, 255, 255, .1)', backdropFilter: 'blur(30px)', borderRadius: 10, padding: '40px', maxWidth: 750, width: '100%', boxShadow: '0 0 10px rgba(0, 0, 0, 0.2)', color: '#fff' },
  title: { margin: '6px 0 16px', color: '#fff', fontSize: 28, fontWeight: '700' },
  backBtn: { padding: '8px 16px', fontSize: 13, cursor: 'pointer', background: '#fff', color: '#333', border: 'none', borderRadius: '40px', fontWeight: '700', marginBottom: '16px' },
  hr: { border: 'none', borderTop: '2px solid rgba(255, 255, 255, .1)', margin: '18px 0' },
  input: { width: '100%', padding: '10px 12px', background: 'transparent', border: '1px solid rgba(255, 255, 255, .2)', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', color: '#fff' },
  select: { width: '100%', padding: '10px 12px', background: 'transparent', border: '1px solid rgba(255, 255, 255, .2)', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', color: '#fff' },
  hint: { fontSize: 12, color: '#fff', margin: '4px 0 0', background: 'transparent', border: '1px solid rgba(255, 255, 255, .2)', padding: '5px 10px', borderRadius: 4 },
  infoBox: { background: 'rgba(255, 255, 255, .05)', border: '1px solid rgba(255, 255, 255, .1)', borderRadius: 6, padding: '8px 12px', fontSize: 13, color: 'rgba(255, 255, 255, 0.9)', marginBottom: 14 },
  extBlock: { marginBottom: 18 },
  extTitle: { fontSize: 13, fontWeight: 600, color: '#fff', display: 'block', marginBottom: 8 },
  checkGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px' },
  checkRow: { display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 13, color: '#fff' },
  tag: { display: 'inline-flex', alignItems: 'center', background: 'rgba(255, 255, 255, .1)', color: '#fff', borderRadius: 12, padding: '3px 10px', fontSize: 12 },
  smallBtn: { padding: '8px 16px', fontSize: 13, cursor: 'pointer', background: '#fff', color: '#333', border: 'none', borderRadius: '40px', fontWeight: '700' },
  primaryBtn: { padding: '10px 24px', fontSize: 14, cursor: 'pointer', background: '#fff', color: '#333', border: 'none', borderRadius: '40px', fontWeight: '700', boxShadow: '0 0 10px rgba(0, 0, 0, 0.1)' },
  navBtnSecondary: { padding: '10px 24px', fontSize: 14, cursor: 'pointer', background: 'rgba(255, 255, 255, .1)', color: '#fff', border: '1px solid rgba(255, 255, 255, .2)', borderRadius: '40px', fontWeight: '700' },
  disabledBtn: { padding: '10px 24px', fontSize: 14, cursor: 'not-allowed', background: 'rgba(255, 255, 255, .05)', color: 'rgba(255, 255, 255, 0.4)', border: '1px solid rgba(255, 255, 255, .1)', borderRadius: '40px', opacity: 0.6 },
  err: { color: '#ff6b6b', fontSize: 13, marginTop: 10, background: 'rgba(255, 107, 107, 0.2)', padding: '7px 12px', borderRadius: 6, border: '1px solid rgba(255, 107, 107, 0.4)' },
  emailBox: { background: 'rgba(76, 175, 80, 0.15)', border: '1px solid rgba(76, 175, 80, 0.3)', borderRadius: 8, padding: '14px 16px', marginTop: 12, color: 'rgba(255, 255, 255, 0.9)' },
  extBadge: { display: 'inline-block', background: 'transparent', borderRadius: 4, padding: '2px 8px', fontSize: 12, color: 'rgba(255,255,255,0.9)' },
};
