import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../../api/client';
import type { T } from '../../i18n/auth';

type Status = 'pending' | 'scanned' | 'approved' | 'expired' | 'rejected';
interface Session { sessionId: string; qrUrl: string; expiresAt: string; }

export function QrLogin({ t, onApproved }: { t: T; onApproved: (token: string, usuario: any) => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<Status | 'loading' | 'error'>('loading');
  const [msg, setMsg] = useState('');

  const create = async () => {
    setStatus('loading'); setMsg('');
    try {
      const { data } = await api.post<Session>('/auth/qr/session');
      setSession(data); setStatus('pending');
    } catch {
      setStatus('error'); setMsg(t.notConfigured);
    }
  };

  useEffect(() => { create(); }, []);

  useEffect(() => {
    if (!session || status !== 'pending') return;
    let alive = true;
    const tick = async () => {
      try {
        const { data } = await api.get<{ status: Status; token?: string; usuario?: any }>(`/auth/qr/status/${session.sessionId}`);
        if (!alive) return;
        setStatus(data.status);
        if (data.status === 'approved' && data.token) {
          onApproved(data.token, data.usuario);
        }
      } catch { /* ignore transient */ }
    };
    const id = setInterval(tick, 2000);
    tick();
    return () => { alive = false; clearInterval(id); };
  }, [session?.sessionId, status]);

  // expiry guard
  useEffect(() => {
    if (!session) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    if (ms <= 0) { setStatus('expired'); return; }
    const id = setTimeout(() => setStatus((s) => (s === 'pending' ? 'expired' : s)), ms);
    return () => clearTimeout(id);
  }, [session?.sessionId]);

  const label = status === 'loading' ? '...' : status === 'pending' ? t.qrPending : status === 'approved' ? t.qrApproved : status === 'expired' ? t.qrExpired : status === 'rejected' ? t.qrRejected : msg;

  return (
    <aside className="qr-login" aria-label={t.qrTitle}>
      <div className="qr-box">
        {session && status !== 'error' ? (
          <QRCodeSVG value={session.qrUrl} size={176} level="M" bgColor="#FFFFFF" fgColor="#181830" includeMargin />
        ) : (
          <div className="qr-placeholder" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="56" height="56" fill="currentColor"><path d="M3 3h8v8H3V3Zm2 2v4h4V5H5Zm6-2h2v2h-2V3Zm2 2h2v2h-2V5Zm-2 2h2v2h-2V7Zm4-4h6v6h-6V3Zm2 2v2h2V5h-2ZM3 13h8v8H3v-8Zm2 2v4h4v-4H5Zm8-2h2v4h-2v-4Zm2 4h2v2h-2v-2Zm-2 2h2v2h-2v-2Zm4-6h2v2h-2v-2Zm2 2h2v6h-4v-2h2v-4Zm-4 4h2v2h-2v-2Z"/></svg>
          </div>
        )}
      </div>
      <p className="qr-title">{t.qrTitle}</p>
      <p className={`qr-status qr-${status}`} role="status" aria-live="polite">{label}</p>
      {(status === 'expired' || status === 'rejected' || status === 'error') && (
        <button type="button" className="btn-sec qr-refresh" onClick={create}>{t.qrRefresh}</button>
      )}
      <p className="qr-note">{t.qrNoMobileSession}</p>
    </aside>
  );
}
