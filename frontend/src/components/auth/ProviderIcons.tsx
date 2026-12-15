import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const S = (p: P) => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...p} />;

export function GoogleIcon(p: P) {
  return <S {...p}><path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 5-0.9 6.7-2.4l-3.4-2.6c-.9.6-2.1 1-3.3 1-2.6 0-4.8-1.7-5.6-4.1H2.9v2.7C4.6 19.9 8 22 12 22Z"/><path fill="#FBBC05" d="M6.4 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.4H2.9A10 10 0 0 0 2 12c0 1.6.4 3.2 1 4.6l3.4-2.7Z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C16.9 2.9 14.7 2 12 2 8 2 4.6 4.1 2.9 7.4l3.5 2.7c.8-2.4 3-4.2 5.6-4.2Z"/></S>;
}
export function FacebookIcon(p: P) {
  return <S {...p}><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.6-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12Z"/></S>;
}
export function AppleIcon(p: P) {
  return <S {...p}><path fill="currentColor" d="M16.5 12.5c0-2.2 1.8-3.2 1.9-3.3-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.8-.4 6.9 1.1 9.1.8 1.1 1.7 2.3 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-.1 2.8-2.2.9-1.3 1.2-2.5 1.3-2.6 0 0-2.5-1-2.5-3.9ZM14.2 5.9c.6-.8 1-1.8.9-2.9-.9 0-2 .6-2.7 1.3-.6.7-1.1 1.8-1 2.8 1 0 2.1-.5 2.8-1.2Z"/></S>;
}
export function MicrosoftIcon(p: P) {
  return <S {...p}><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></S>;
}
export function GitHubIcon(p: P) {
  return <S {...p}><path fill="currentColor" d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.4-1.1.7-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.5-1.3.1-2.7 0 0 .9-.3 2.8 1a9.7 9.7 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1 .6 1.4.2 2.4.1 2.7.7.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 4.9.4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"/></S>;
}
export function MailIcon(p: P) { return <S {...p} fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></S>; }
export function LockIcon(p: P) { return <S {...p} fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></S>; }
export function QrIcon(p: P) { return <S {...p} fill="currentColor"><path d="M3 3h8v8H3V3Zm2 2v4h4V5H5Zm6-2h2v2h-2V3Zm2 2h2v2h-2V5Zm-2 2h2v2h-2V7Zm4-4h6v6h-6V3Zm2 2v2h2V5h-2ZM3 13h8v8H3v-8Zm2 2v4h4v-4H5Zm8-2h2v4h-2v-4Zm2 4h2v2h-2v-2Zm-2 2h2v2h-2v-2Zm4-6h2v2h-2v-2Zm2 2h2v6h-4v-2h2v-4Zm-4 4h2v2h-2v-2Z"/></S>; }
