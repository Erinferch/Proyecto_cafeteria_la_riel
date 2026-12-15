import { FormEvent, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, mensajeError } from '../api/client';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);

  const errores = useMemo(() => {
    const e: Record<string,string> = {};
    if (!token) e.token = 'Falta el token. Abre el enlace desde tu correo.';
    if (!password) e.password = 'La contraseña es obligatoria.';
    else if (password.length < 8) e.password = 'La contraseña debe tener al menos 8 caracteres.';
    if (confirm !== password) e.confirm = 'Las contraseñas no coinciden.';
    return e;
  }, [token, password, confirm]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (Object.keys(errores).length) { setError(Object.values(errores)[0]); return; }
    setEnviando(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setOk(true);
    } catch (err) {
      setError(mensajeError(err));
    } finally { setEnviando(false); }
  };

  return (
    <main className="login-page">
      <div className="login-backdrop" aria-hidden="true"><div className="login-visual-bg" /></div>
      <div className="login-modal" style={{ maxWidth: 520, margin: '40px auto' }}>
        <div className="login-modal-left" style={{ width: '100%' }}>
          <div className="login-brand">
            <div className="brand-mark"><img src="/brand/logo-light.png" alt="El Café de la Riel" /></div>
            <div><strong>El Café de la Riel</strong><span>Panel de gestión</span></div>
          </div>
          <span className="eyebrow">Acceso</span>
          <h2>Crear o restablecer contraseña</h2>
          <p className="login-sub">Escribe una contraseña nueva para tu cuenta. Si tu cuenta fue creada con Google, esto también te permitirá entrar con correo y contraseña.</p>

          {ok ? (
            <div className="notice-ok" role="status">
              Tu contraseña se guardó correctamente. Ya puedes <Link to="/login">iniciar sesión</Link>.
            </div>
          ) : (
            <form className="login-form" onSubmit={submit} noValidate>
              <label htmlFor="password">Nueva contraseña</label>
              <div className="input-wrap">
                <input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <label htmlFor="confirm">Confirmar contraseña</label>
              <div className="input-wrap">
                <input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
              {error && <div className="alerta" role="alert">{error}</div>}
              <button className="login-submit" type="submit" disabled={enviando || !token}>
                {enviando ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          )}

          <p className="login-switch" style={{ marginTop: 16 }}>
            <Link className="link-inline" to="/login">Volver a iniciar sesión</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
