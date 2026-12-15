import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, mensajeError } from '../api/client';

export default function VerificarCorreo() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [estado, setEstado] = useState<'loading'|'ok'|'error'>('loading');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!token) { setEstado('error'); setMsg('Falta el token de verificación.'); return; }
    (async () => {
      try {
        await api.post('/auth/verify-email', { token });
        setEstado('ok');
      } catch (e) {
        setEstado('error');
        setMsg(mensajeError(e));
      }
    })();
  }, [token]);

  return (
    <main className="login-page">
      <div className="login-backdrop" aria-hidden="true"><div className="login-visual-bg" /></div>
      <div className="login-modal" style={{ maxWidth: 520, margin: '40px auto' }}>
        <div className="login-modal-left" style={{ width: '100%' }}>
          <div className="login-brand">
            <div className="brand-mark"><img src="/brand/logo-light.png" alt="El Café de la Riel" /></div>
            <div><strong>El Café de la Riel</strong><span>Panel de gestión</span></div>
          </div>
          <h2>Verificación de correo</h2>
          {estado === 'loading' && <p className="login-sub">Verificando tu correo…</p>}
          {estado === 'ok' && <div className="notice-ok" role="status">Tu correo fue verificado. Ya puedes <Link to="/login">iniciar sesión</Link>.</div>}
          {estado === 'error' && <div className="alerta" role="alert">{msg || 'No se pudo verificar el correo.'} <div style={{marginTop:8}}><Link to="/login">Volver al inicio</Link></div></div>}
        </div>
      </div>
    </main>
  );
}
