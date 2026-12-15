import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { api, mensajeError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { t as i18n } from '../../i18n/auth';
import { QrLogin } from './QrLogin';
import { SocialButtons, type Provider } from './SocialButtons';
import { LockIcon, MailIcon } from './ProviderIcons';

type Mode = 'login' | 'register' | 'code';

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
  if (!pw) return { score: 0, label: '', level: 'none' as const };
  if (score <= 1) return { score: 1, label: 'Débil', level: 'weak' as const };
  if (score <= 2) return { score: 2, label: 'Intermedia', level: 'medium' as const };
  return { score: 3, label: 'Fuerte', level: 'strong' as const };
}

function formatMs(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function LoginModal() {
  const { login, loginWithToken } = useAuth();
  const t = i18n.es;
  const [mode, setMode] = useState<Mode>('login');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const [tocado, setTocado] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [socialBusy, setSocialBusy] = useState<Provider | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeSending, setCodeSending] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);

  // CAPTCHA
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);

  // lockout countdown
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [lockRemainingMs, setLockRemainingMs] = useState(0);

  const loadCaptcha = async () => {
    setCaptchaLoading(true);
    try {
      const { data } = await api.get('/auth/captcha');
      setCaptchaId(data.captchaId);
      setCaptchaImage(data.image);
      setCaptchaAnswer('');
    } catch {
      setCaptchaImage('');
    } finally {
      setCaptchaLoading(false);
    }
  };

  useEffect(() => { dialogRef.current?.focus(); }, []);
  useEffect(() => { if (mode === 'code') codeInputRef.current?.focus(); }, [mode]);
  useEffect(() => { void loadCaptcha(); }, []);

  // resend countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  // lockout countdown
  useEffect(() => {
    if (!lockedUntil) { setLockRemainingMs(0); return; }
    const tick = () => {
      const remaining = lockedUntil - Date.now();
      if (remaining <= 0) {
        setLockedUntil(null);
        setLockRemainingMs(0);
        setErrorCode(null);
        setError('');
        void loadCaptcha();
      } else {
        setLockRemainingMs(remaining);
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [lockedUntil]);

  // Handle OAuth callback token in URL (?token=... or #token=...)
  useEffect(() => {
    const url = new URL(window.location.href);
    const token = url.searchParams.get('token') || new URLSearchParams(url.hash.replace(/^#/, '')).get('token');
    const oauthError = url.searchParams.get('oauth_error');
    if (oauthError) { setError(decodeURIComponent(oauthError)); }
    if (token) {
      (async () => {
        try { await loginWithToken(token); url.searchParams.delete('token'); url.hash = ''; window.history.replaceState({}, '', url.pathname + url.search); }
        catch (e) { setError(mensajeError(e)); }
      })();
    }
  }, []);

  const pwStrength = useMemo(() => passwordStrength(password), [password]);

  const errores = useMemo(() => {
    const e: Record<string, string> = {};
    if (!correo.trim()) e.correo = t.emailRequired;
    else if (!emailRe.test(correo.trim())) e.correo = t.emailInvalid;
    if (mode === 'register') {
      if (!password) e.password = t.passwordRequired;
      else if (password.length < 8) e.password = t.passwordMin;
      else if (pwStrength.level === 'weak') e.password = 'La contraseña es débil. Usa mayúsculas, minúsculas, números y un símbolo.';
      if (!nombre.trim()) e.nombre = t.nameRequired;
      if (!apellido.trim()) e.apellido = t.lastNameRequired;
      if (!acepta) e.acepta = t.termsRequired;
    } else if (mode === 'login') {
      if (password && password.length < 8) e.password = t.passwordMin;
      if (!captchaAnswer.trim()) e.captcha = 'Resuelve el CAPTCHA.';
    }
    return e;
  }, [correo, password, nombre, apellido, acepta, mode, t, captchaAnswer, pwStrength.level]);

  const valido = Object.keys(errores).length === 0;
  const touch = (k: string) => setTocado((s) => ({ ...s, [k]: true }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTocado({ correo: true, password: true, nombre: true, apellido: true, acepta: true, captcha: true });
    if (!valido) return;
    if (lockedUntil && lockedUntil > Date.now()) return;
    setError(''); setInfo(''); setErrorCode(null); setEnviando(true);
    try {
      if (mode === 'login') {
        const email = correo.trim().toLowerCase();
        const { data } = await api.post('/auth/login', { correo: email, password: password || undefined, captchaId, captchaAnswer: captchaAnswer.trim() });
        if (data?.requiresCode) {
          setMode('code');
          setCode('');
          setResendIn(30);
          setInfo('');
          setError('');
          return;
        }
        if (data?.token) {
          await loginWithToken(data.token, data.usuario);
        } else {
          await login(email, password);
        }
      } else {
        const email = correo.trim().toLowerCase();
        await api.post('/auth/register', { nombre: nombre.trim(), apellido: apellido.trim(), correo: email, password });
        setInfo('Cuenta creada. Iniciando sesión.');
        // auto-login using current captcha
        const { data } = await api.post('/auth/login', { correo: email, password, captchaId, captchaAnswer: captchaAnswer.trim() });
        if (data?.token) {
          await loginWithToken(data.token, data.usuario);
        } else if (data?.requiresCode) {
          setMode('code'); setCode(''); setResendIn(30); setInfo(''); setError('');
        }
      }
    } catch (err: any) {
      const data = err?.response?.data;
      const msg = typeof data?.message === 'string' ? data.message : mensajeError(err);
      setErrorCode(data?.code || null);

      if (data?.code === 'ACCOUNT_LOCKED') {
        const until = data?.lockedUntil ? new Date(data.lockedUntil).getTime() : (Date.now() + (Number(data?.retryAfterMs) || 15 * 60 * 1000));
        setLockedUntil(until);
        setError('Demasiados intentos fallidos. Intenta de nuevo en el tiempo indicado.');
        setPassword('');
        void loadCaptcha();
        return;
      }

      // Captcha or normal errors: refresh captcha for next attempt
      if (mode === 'login') void loadCaptcha();

      // If backend still returns NO_PASSWORD (older server), fall back to sending code.
      if (data?.code === 'NO_PASSWORD' || data?.code === 'ACCOUNT_EXISTS_NO_PASSWORD') {
        try {
          await api.post('/auth/email-code/send', { correo: correo.trim().toLowerCase() });
          setMode('code');
          setCode('');
          setResendIn(30);
          setError('');
          setErrorCode(null);
          return;
        } catch { /* show original message below */ }
      }
      setError(msg);
    }
    finally { setEnviando(false); }
  };

  const social = async (provider: Provider) => {
    setError(''); setInfo(''); setSocialBusy(provider);
    try {
      const base = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
      window.location.href = `${base}/auth/${provider}`;
    } catch (err) {
      setError(mensajeError(err));
      setSocialBusy(null);
    }
  };

  const verifyCode = async (codeValue?: string) => {
    const c = (codeValue ?? code).trim();
    if (!/^\d{6}$/.test(c)) { setError('Ingresa el código de 6 dígitos.'); return; }
    setError(''); setInfo(''); setCodeSending(true);
    try {
      const { data } = await api.post('/auth/email-code/verify', { correo: correo.trim().toLowerCase(), code: c });
      if (data?.token) {
        await loginWithToken(data.token, data.usuario);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(typeof msg === 'string' ? msg : 'Código incorrecto.');
    } finally { setCodeSending(false); }
  };

  const resendCode = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (resendIn > 0) return;
    setError(''); setInfo('');
    try {
      await api.post('/auth/email-code/send', { correo: correo.trim().toLowerCase() });
      setResendIn(30);
      setInfo('Te enviamos un nuevo código.');
      setCode('');
      codeInputRef.current?.focus();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(typeof msg === 'string' ? msg : mensajeError(err));
    }
  };

  const onCodeChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !codeSending) {
      void verifyCode(digits);
    }
  };

  const forgot = async (e: React.MouseEvent) => {
    e.preventDefault();
    setError(''); setInfo(''); setErrorCode(null);
    if (!correo.trim() || !emailRe.test(correo.trim())) { setTocado((s) => ({ ...s, correo: true })); return; }
    try {
      await api.post('/auth/forgot-password', { correo: correo.trim().toLowerCase() });
      setInfo('Si el correo existe, recibirás un enlace para crear o restablecer tu contraseña.');
    } catch (err) { setError(mensajeError(err)); }
  };

  // ===== CODE VERIFICATION SCREEN =====
  if (mode === 'code') {
    return (
      <main className="login-page">
        <div className="login-backdrop" aria-hidden="true">
          <div className="login-visual-bg" />
        </div>

        <div className="login-modal" role="dialog" aria-modal="true" aria-label="Verificación" tabIndex={-1} ref={dialogRef}>
          <div className="login-modal-left">
            <div className="login-brand">
              <div className="brand-mark"><img src="/brand/logo-light.png" alt="El Café de la Riel" /></div>
              <div><strong>El Café de la Riel</strong><span>Panel de gestión</span></div>
            </div>

            <span className="eyebrow">Verificación</span>
            <h2>Consulta tu bandeja de entrada</h2>
            <p className="login-sub">
              Introduce el código de verificación que acabamos de enviar a <strong>{correo.trim()}</strong>
            </p>

            <form className="login-form" onSubmit={(e) => { e.preventDefault(); void verifyCode(); }} noValidate>
              <label htmlFor="code">Código</label>
              <div className={`input-wrap ${error ? 'invalid' : ''}`}>
                <span className="input-icon">#</span>
                <input
                  id="code"
                  ref={codeInputRef}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={(e) => onCodeChange(e.target.value)}
                  aria-invalid={!!error}
                  aria-describedby={error ? 'err-code' : undefined}
                />
              </div>
              <p style={{ fontSize: 12, color: '#6b6b6b', marginTop: 6 }}>Si no lo ves, revisa Spam o Promociones.</p>
              {error && <p className="field-error" id="err-code" role="alert">{error}</p>}
              {info && <div className="notice-ok" role="status">{info}</div>}

              <button className="login-submit" type="submit" disabled={codeSending || code.length !== 6} aria-busy={codeSending}>
                {codeSending ? 'Verificando…' : 'Continuar'}
              </button>
            </form>

            <p className="login-switch" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="link-inline"
                onClick={resendCode}
                disabled={resendIn > 0}
                aria-disabled={resendIn > 0}
              >
                {resendIn > 0 ? `Reenviar correo electrónico (${resendIn}s)` : 'Reenviar correo electrónico'}
              </button>
            </p>

            <div className="login-divider" role="separator"><span>o</span></div>

            <button
              type="button"
              className="social-btn"
              onClick={() => { setMode('login'); setError(''); setInfo(''); setCode(''); }}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              Continuar con contraseña
            </button>

            <p className="login-legal">
              <a href="/terminos" target="_blank" rel="noreferrer">{t.terms}</a>
              <span aria-hidden="true">·</span>
              <a href="/privacidad" target="_blank" rel="noreferrer">{t.privacy}</a>
            </p>
          </div>

          <div className="login-modal-right">
            <QrLogin t={t} onApproved={async (token, usuario) => { await loginWithToken(token, usuario); }} />
          </div>
        </div>
      </main>
    );
  }

  // ===== LOGIN / REGISTER SCREEN =====
  const locked = !!lockedUntil && lockRemainingMs > 0;

  return (
    <main className="login-page">
      <div className="login-backdrop" aria-hidden="true">
        <div className="login-visual-bg" />
      </div>

      <div className="login-modal" role="dialog" aria-modal="true" aria-label={t.welcome} tabIndex={-1} ref={dialogRef}>
        <div className="login-modal-left">
          <div className="login-brand">
            <div className="brand-mark"><img src="/brand/logo-light.png" alt="El Café de la Riel" /></div>
            <div><strong>El Café de la Riel</strong><span>Panel de gestión</span></div>
          </div>

          <div className="login-tabs" role="tablist" aria-label="Tipo de acceso">
            <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); setInfo(''); }}>
              {t.login}
            </button>
            <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); setInfo(''); }}>
              {t.register}
            </button>
          </div>

          <span className="eyebrow">{mode === 'login' ? t.welcomeBack : t.createAccount}</span>
          <h2>{t.welcome}</h2>
          <p className="login-sub">{mode === 'login' ? 'Accede al panel para continuar con la gestión de la cafetería.' : 'Crea una cuenta para empezar a usar el panel.'}</p>

          <form className="login-form" onSubmit={submit} noValidate>
            {mode === 'register' && (
              <div className="fila-2">
                <div>
                  <label htmlFor="nombre">{t.name}</label>
                  <div className={`input-wrap ${tocado.nombre && errores.nombre ? 'invalid' : ''}`}>
                    <span className="input-icon">Aa</span>
                    <input id="nombre" autoComplete="given-name" value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={() => touch('nombre')} aria-invalid={!!(tocado.nombre && errores.nombre)} aria-describedby="err-nombre" />
                  </div>
                  {tocado.nombre && errores.nombre && <p className="field-error" id="err-nombre" role="alert">{errores.nombre}</p>}
                </div>
                <div>
                  <label htmlFor="apellido">{t.lastName}</label>
                  <div className={`input-wrap ${tocado.apellido && errores.apellido ? 'invalid' : ''}`}>
                    <span className="input-icon">Aa</span>
                    <input id="apellido" autoComplete="family-name" value={apellido} onChange={(e) => setApellido(e.target.value)} onBlur={() => touch('apellido')} aria-invalid={!!(tocado.apellido && errores.apellido)} aria-describedby="err-apellido" />
                  </div>
                  {tocado.apellido && errores.apellido && <p className="field-error" id="err-apellido" role="alert">{errores.apellido}</p>}
                </div>
              </div>
            )}

            <label htmlFor="correo">{t.email}</label>
            <div className={`input-wrap ${tocado.correo && errores.correo ? 'invalid' : ''}`}>
              <span className="input-icon"><MailIcon width={18} height={18} /></span>
              <input id="correo" type="email" autoComplete="username" placeholder="tucorreo@ejemplo.com" value={correo} onChange={(e) => setCorreo(e.target.value)} onBlur={() => touch('correo')} aria-invalid={!!(tocado.correo && errores.correo)} aria-describedby="err-correo" required />
            </div>
            {tocado.correo && errores.correo && <p className="field-error" id="err-correo" role="alert">{errores.correo}</p>}

            <div className="label-row">
              <label htmlFor="password">{t.password}</label>
              {mode === 'login' && <a className="link-muted" href="#" onClick={forgot}>{t.forgot}</a>}
            </div>
            <div className={`input-wrap ${tocado.password && errores.password ? 'invalid' : ''}`}>
              <span className="input-icon"><LockIcon width={18} height={18} /></span>
              <input id="password" type={ver ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => touch('password')} aria-invalid={!!(tocado.password && errores.password)} aria-describedby="err-password" />
              <button type="button" className="toggle-pass" onClick={() => setVer(!ver)} aria-pressed={ver} aria-label={ver ? t.hide : t.show}>{ver ? t.hide : t.show}</button>
            </div>
            {tocado.password && errores.password && <p className="field-error" id="err-password" role="alert">{errores.password}</p>}

            {mode === 'register' && password.length > 0 && (
              <div style={{ marginTop: 8, marginBottom: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span>Seguridad de la contraseña</span>
                  <strong style={{ color: pwStrength.level === 'strong' ? '#2f8f5b' : pwStrength.level === 'medium' ? '#c58a1a' : '#c94a4a' }}>{pwStrength.label}</strong>
                </div>
                <div style={{ height: 8, background: '#ece3d8', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: pwStrength.level === 'strong' ? '100%' : pwStrength.level === 'medium' ? '66%' : '33%', height: '100%', background: pwStrength.level === 'strong' ? '#2f8f5b' : pwStrength.level === 'medium' ? '#d89b2a' : '#d45a5a', transition: 'width .2s ease' }} />
                </div>
                <p style={{ fontSize: 12, color: '#6b6b6b', marginTop: 6 }}>Usa 8+ caracteres, mayúsculas, minúsculas, números y un símbolo.</p>
              </div>
            )}

            {mode === 'login' && (
              <div style={{ marginTop: 8 }}>
                <div className="label-row">
                  <label htmlFor="captcha">Verificación (CAPTCHA)</label>
                  <button type="button" className="link-muted" onClick={() => void loadCaptcha()} disabled={captchaLoading}>{captchaLoading ? 'Cargando…' : 'Cambiar'}</button>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
                   <div className="captcha-image-box">
                     {captchaImage ? <img src={captchaImage} alt="Código CAPTCHA de letras" /> : <span>Cargando CAPTCHA…</span>}
                   </div>
                  <div className={`input-wrap ${tocado.captcha && errores.captcha ? 'invalid' : ''}`} style={{ flex: 1 }}>
                    <span className="input-icon">?</span>
                     <input id="captcha" autoComplete="off" placeholder="Escribe las letras" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 5))} onBlur={() => touch('captcha')} aria-invalid={!!(tocado.captcha && errores.captcha)} aria-describedby="err-captcha" disabled={locked} />
                  </div>
                </div>
                {tocado.captcha && errores.captcha && <p className="field-error" id="err-captcha" role="alert">{errores.captcha}</p>}
              </div>
            )}

            {mode === 'register' && (
              <label className="terms-check">
                <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} onBlur={() => touch('acepta')} aria-invalid={!!(tocado.acepta && errores.acepta)} />
                <span>{t.acceptTerms.split('Términos')[0]}<a href="/terminos" target="_blank" rel="noreferrer">{t.terms}</a> y la <a href="/privacidad" target="_blank" rel="noreferrer">{t.privacy}</a></span>
              </label>
            )}
            {tocado.acepta && errores.acepta && <p className="field-error" role="alert">{errores.acepta}</p>}

            {error && (
              <div className="alerta" role="alert">
                <div>{error}</div>
                {errorCode === 'ACCOUNT_LOCKED' && locked && (
                  <div style={{ marginTop: 10, fontWeight: 700 }}>
                    Podrás intentar de nuevo en: {formatMs(lockRemainingMs)}
                  </div>
                )}
                {errorCode === 'ACCOUNT_EXISTS' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <button type="button" className="btn-sec" onClick={() => { setMode('login'); setError(''); setErrorCode(null); }}>
                      Ir a iniciar sesión
                    </button>
                  </div>
                )}
              </div>
            )}
            {info && <div className="notice-ok" role="status">{info}</div>}

            <button className="login-submit" type="submit" disabled={enviando || !valido || (mode === 'login' && locked)} aria-busy={enviando}>
              {locked ? `Espera ${formatMs(lockRemainingMs)}` : (enviando ? (mode === 'login' ? t.loggingIn : t.registering) : (mode === 'login' ? t.login : t.register))}
            </button>
          </form>

          <div className="login-divider" role="separator"><span>{t.or}</span></div>
          <SocialButtons t={t} onSelect={social} busy={!!socialBusy || enviando || locked} />

          <p className="login-switch">
            {mode === 'login' ? (<>{t.newHere} <button type="button" className="link-inline" onClick={() => setMode('register')}>{t.joinFree}</button></>) : (<>{t.haveAccount} <button type="button" className="link-inline" onClick={() => setMode('login')}>{t.signIn}</button></>)}
          </p>

          <p className="login-legal">
            <a href="/terminos" target="_blank" rel="noreferrer">{t.terms}</a>
            <span aria-hidden="true">·</span>
            <a href="/privacidad" target="_blank" rel="noreferrer">{t.privacy}</a>
          </p>
        </div>

        <div className="login-modal-right">
          <QrLogin t={t} onApproved={async (token, usuario) => { await loginWithToken(token, usuario); }} />
        </div>
      </div>
    </main>
  );
}
