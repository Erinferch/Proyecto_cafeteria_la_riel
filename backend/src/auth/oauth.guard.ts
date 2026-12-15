import { ExecutionContext, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';

function providerConfigured(config: ConfigService, provider: string) {
  const map: Record<string, [string, string]> = {
    google: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    facebook: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    apple: ['APPLE_CLIENT_ID', 'APPLE_TEAM_ID'],
    microsoft: ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'],
    github: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
  };
  const keys = map[provider];
  if (!keys) return false;
  return keys.every((k) => {
    const v = config.get<string>(k);
    return v && v !== 'missing' && !v.startsWith('tu_') && !v.startsWith('TU_');
  });
}

export function OAuthGuard(provider: string) {
  @Injectable()
  class Guard extends AuthGuard(provider) {
    constructor(private readonly config: ConfigService) { super({ session: false }); }

    canActivate(context: ExecutionContext) {
      if (!providerConfigured(this.config, provider)) {
        const res = context.switchToHttp().getResponse();
        const front = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, '');
        const accept = (context.switchToHttp().getRequest().headers?.accept || '') as string;
        if (accept.includes('text/html')) {
          res.redirect(`${front}/login?oauth_error=${encodeURIComponent(`El inicio de sesión con ${provider} no está configurado todavía.`)}`);
          return false;
        }
        throw new ServiceUnavailableException(`El inicio de sesión con ${provider} no está configurado todavía.`);
      }
      return super.canActivate(context);
    }

    handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
      if (err || !user) {
        const req = context.switchToHttp().getRequest();
        const res = context.switchToHttp().getResponse();
        const front = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, '');
        const reason = err?.message || info?.message || 'No se pudo completar el inicio de sesión.';
        console.error(`[oauth:${provider}]`, reason, err?.stack || err || info);
        if (!res.headersSent) {
          res.redirect(`${front}/login?oauth_error=${encodeURIComponent(`No se pudo iniciar sesión con ${provider}. ${reason}`)}`);
        }
        // mark so controller can skip
        (req as any).__oauthError = true;
        return null;
      }
      return user;
    }
  }
  return Guard;
}
