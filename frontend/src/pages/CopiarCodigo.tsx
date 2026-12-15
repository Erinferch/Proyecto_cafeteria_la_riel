import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export default function CopiarCodigo() {
  const [code, setCode] = useState('');
  const [estado, setEstado] = useState<'loading' | 'copied' | 'error' | 'missing'>('loading');

  useEffect(() => {
    // Read code from URL fragment (#c=123456) so it never hits the server logs.
    const hash = window.location.hash || '';
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const c = (params.get('c') || '').replace(/\D/g, '').slice(0, 6);
    if (!c) {
      setEstado('missing');
      return;
    }
    setCode(c);

    const copy = async () => {
      try {
        await navigator.clipboard.writeText(c);
        setEstado('copied');
      } catch {
        // Fallback for browsers/contexts that block clipboard API
        try {
          const ta = document.createElement('textarea');
          ta.value = c;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok) { setEstado('copied'); return; }
        } catch { /* ignore */ }
        setEstado('error');
      } finally {
        // Remove the fragment from the URL so the code is not left in the address bar/history.
        try {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch { /* ignore */ }
      }
    };

    void copy();
  }, []);

  return (
    <main className="login-page">
      <div className="login-backdrop" aria-hidden="true"><div className="login-visual-bg" /></div>
      <div className="login-modal" style={{ maxWidth: 520, margin: '40px auto' }}>
        <div className="login-modal-left" style={{ width: '100%' }}>
          <div className="login-brand">
            <div className="brand-mark"><img src="/brand/logo-light.png" alt="El Café de la Riel" /></div>
            <div><strong>El Café de la Riel</strong><span>Panel de gestión</span></div>
          </div>
          <span className="eyebrow">Verificación</span>
          <h2>Código de inicio de sesión</h2>

          {estado === 'loading' && <p className="login-sub">Copiando el código…</p>}

          {estado === 'copied' && (
            <>
              <div className="notice-ok" role="status" style={{ marginBottom: 16 }}>
                Código copiado ✓
              </div>
              <p className="login-sub">Vuelve a la ventana de inicio de sesión y pega el código.</p>
              <div style={{ marginTop: 12 }}>
                <Link className="login-submit" to="/login" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }}>
                  Volver al inicio de sesión
                </Link>
              </div>
            </>
          )}

          {(estado === 'error' || estado === 'missing') && (
            <>
              {estado === 'missing' ? (
                <div className="alerta" role="alert">No se encontró un código en este enlace.</div>
              ) : (
                <p className="login-sub">No se pudo copiar automáticamente. Copia el código manualmente:</p>
              )}
              {code && (
                <div style={{ background: '#f2f2f2', borderRadius: 8, padding: '24px 16px', textAlign: 'center', margin: '16px 0' }}>
                  <span style={{ fontSize: 36, fontWeight: 700, letterSpacing: 10, color: '#1f1f1f', userSelect: 'all' as const, WebkitUserSelect: 'all' as const, display: 'inline-block' }}>
                    {code.split('').join(' ')}
                  </span>
                </div>
              )}
              <p className="login-sub" style={{ fontSize: 13, color: '#6b6b6b' }}>Selecciona el código y cópialo (Ctrl+C).</p>
              <div style={{ marginTop: 12 }}>
                <Link className="login-submit" to="/login" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }}>
                  Volver al inicio de sesión
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
