import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-google-oauth20';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('GOOGLE_CLIENT_ID') || 'missing',
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET') || 'missing',
      callbackURL: config.get<string>('GOOGLE_CALLBACK_URL') || 'http://localhost:4000/api/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  async validate(_accessToken: string, _refreshToken: string, profile: Profile) {
    const email = profile.emails?.[0]?.value || null;
    // passport-google-oauth20 may expose verification as emails[0].verified or profile._json.email_verified
    const verifiedRaw = (profile.emails?.[0] as any)?.verified ?? (profile as any)?._json?.email_verified;
    const emailVerified = verifiedRaw === true || verifiedRaw === 'true';
    return {
      provider: 'google',
      providerUserId: profile.id,
      email,
      nombre: profile.name?.givenName || profile.displayName || 'Usuario',
      apellido: profile.name?.familyName || '',
      fotoUrl: profile.photos?.[0]?.value || null,
      emailVerified,
    };
  }
}
