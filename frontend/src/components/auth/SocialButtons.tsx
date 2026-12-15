import { useState } from 'react';
import { AppleIcon, FacebookIcon, GitHubIcon, GoogleIcon, MicrosoftIcon } from './ProviderIcons';
import type { T } from '../../i18n/auth';

export type Provider = 'google' | 'facebook' | 'apple' | 'microsoft' | 'github';

const providers: { id: Provider; label: (t: T) => string; Icon: typeof GoogleIcon; className: string }[] = [
  { id: 'google', label: (t) => t.continueGoogle, Icon: GoogleIcon, className: 'social-google' },
  { id: 'facebook', label: (t) => t.continueFacebook, Icon: FacebookIcon, className: 'social-facebook' },
  { id: 'apple', label: (t) => t.continueApple, Icon: AppleIcon, className: 'social-apple' },
  { id: 'microsoft', label: (t) => t.continueMicrosoft, Icon: MicrosoftIcon, className: 'social-microsoft' },
  { id: 'github', label: (t) => t.continueGithub, Icon: GitHubIcon, className: 'social-github' },
];

export function SocialButtons({ t, onSelect, busy }: { t: T; onSelect: (p: Provider) => void; busy?: boolean }) {
  const [more, setMore] = useState(false);
  const visible = more ? providers : providers.slice(0, 2);
  return (
    <div className="social-buttons">
      {visible.map(({ id, label, Icon, className }) => (
        <button key={id} type="button" className={`social-btn ${className}`} onClick={() => onSelect(id)} disabled={busy}>
          <span className="social-icon"><Icon width={20} height={20} /></span>
          <span>{label(t)}</span>
        </button>
      ))}
      {!more && providers.length > 2 && (
        <button type="button" className="social-more" onClick={() => setMore(true)} disabled={busy} aria-expanded={more}>
          {t.moreOptions}
        </button>
      )}
    </div>
  );
}
