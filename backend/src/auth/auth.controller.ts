import { Body, Controller, Get, Post, Put, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { CurrentUser, Public, Roles, type AuthUser } from '../common/decorators';
import { ChangePasswordDto, ConfirmPasswordCodeDto, ForgotPasswordDto, LoginDto, RegisterDto, RequestPasswordCodeDto, ResetPasswordDto, SendEmailCodeDto, UpdateProfileDto, VerifyEmailCodeDto } from './auth.dto';
import { AuthService } from './auth.service';
import { OAuthGuard } from './oauth.guard';
import { cloudinaryStorage } from '../cloudinary/cloudinary.storage';

const GoogleGuard = OAuthGuard('google');

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}

  private front() { return (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, ''); }
  private cookieOpts() {
    const secure = String(this.config.get('COOKIE_SECURE') || 'false') === 'true' || this.front().startsWith('https://');
    return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: 1000 * 60 * 60 * 8 };
  }
  private setAuthCookie(res: Response, token: string) { res.cookie('access_token', token, this.cookieOpts()); }

  @Public()
  @Get('captcha')
  captcha() {
    return this.auth.generateCaptcha();
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || null;
    const ua = req.headers['user-agent'] || null;
    try {
      this.auth.verifyCaptcha(dto.captchaId, dto.captchaAnswer);
      const out: any = await this.auth.login(dto as any, { ip, ua });
      // Passwordless email-code flow: no session yet.
      if (out?.requiresCode) return out;
      this.setAuthCookie(res, out.token);
      await this.auth.logAccess({ userId: out.usuario?.id_usuario, correo: out.usuario?.correo, evento: 'LOGIN', ip, userAgent: ua, detalle: 'password' });
      return out;
    } catch (e: any) {
      const status = e?.status || e?.response?.statusCode;
      const code = e?.response?.code;
      if (status === 429 && code === 'ACCOUNT_LOCKED') {
        await this.auth.logAccess({ correo: dto.correo, evento: 'LOGIN_BLOCKED', ip, userAgent: ua, detalle: 'locked' });
      } else if (status === 401) {
        await this.auth.logAccess({ correo: dto.correo, evento: 'LOGIN_FAILED', ip, userAgent: ua, detalle: 'bad_credentials' });
      }
      throw e;
    }
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const out = await this.auth.register(dto);
    this.setAuthCookie(res, out.token);
    return out;
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Put('password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.auth.cambiarPassword(user.id, dto);
  }

  @Put('profile')
  profile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.auth.actualizarPerfil(user.id, dto);
  }

  @Post('profile/photo')
  @UseInterceptors(FileInterceptor('foto', { storage: cloudinaryStorage }))
  profilePhoto(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {
    return this.auth.actualizarFotoPerfil(user.id, file?.path);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('forgot-password')
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.correo);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('reset-password')
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('request-password-code')
  requestPasswordCode(@Body() dto: RequestPasswordCodeDto) {
    return this.auth.requestPasswordCode(dto.correo);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('confirm-password-code')
  confirmPasswordCode(@Body() dto: ConfirmPasswordCodeDto) {
    return this.auth.confirmPasswordCode(dto);
  }

  // Email login code (ChatGPT-style). No session is issued by /send.
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 60 * 1000 } }) // max 5 per hour per IP (also limited per-email in service)
  @Post('email-code/send')
  async sendEmailCode(@Body() dto: SendEmailCodeDto) {
    const email = (dto.correo || dto.email || '').trim();
    return this.auth.sendEmailLoginCode(email);
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60 * 1000 } })
  @Post('email-code/verify')
  async verifyEmailCode(@Body() dto: VerifyEmailCodeDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const email = (dto.correo || dto.email || '').trim();
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || null;
    const ua = req.headers['user-agent'] || null;
    const out = await this.auth.verifyEmailLoginCode(email, dto.code);
    this.setAuthCookie(res, out.token);
    await this.auth.logAccess({ userId: out.usuario?.id_usuario, correo: out.usuario?.correo, evento: 'LOGIN', ip, userAgent: ua, detalle: 'email_code' });
    return out;
  }

  @Public()
  @Post('verify-email')
  verify(@Body() body: { token: string }) {
    return this.auth.verifyEmail(body.token);
  }

  @Public()
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || null;
    const ua = req.headers['user-agent'] || null;
    const token = req.cookies?.['access_token'] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const payload: any = token ? this.auth.decodeToken(token) : null;
    const userId = payload?.sub || payload?.id;
    if (userId) await this.auth.logAccess({ userId: Number(userId), evento: 'LOGOUT', ip, userAgent: ua });
    res.clearCookie('access_token', { path: '/' });
    return { ok: true };
  }

  @Roles('ADMIN')
  @Get('access-logs')
  accessLogs() {
    return this.auth.listAccessLogs(200);
  }

  // ===== GOOGLE =====
  @Public()
  @Get('google')
  @UseGuards(GoogleGuard)
  googleStart() { /* passport redirects */ }

  @Public()
  @Get('google/callback')
  @UseGuards(GoogleGuard)
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    if ((req as any).__oauthError || res.headersSent) return;
    try {
      const profile = req.user as any;
      if (!profile?.providerUserId) {
        if (!res.headersSent) return res.redirect(`${this.front()}/login?oauth_error=${encodeURIComponent('No se recibió el perfil de Google. Intenta de nuevo.')}`);
        return;
      }
      const out = await this.auth.findOrCreateFromSocial(profile);
      this.setAuthCookie(res, out.token);
      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || (req as any).ip || null;
      const ua = (req.headers['user-agent'] as string) || null;
      await this.auth.logAccess({ userId: out.usuario?.id_usuario, correo: out.usuario?.correo, evento: 'LOGIN', ip, userAgent: ua, detalle: 'google' });
      // pass token for SPA (localStorage compatibility); Phase 5 will move to cookie-only
      return res.redirect(`${this.front()}/login?token=${encodeURIComponent(out.token)}`);
    } catch (e: any) {
      const msg = e?.response?.message || e?.message || 'No se pudo iniciar sesión con Google';
      console.error('[google callback]', e);
      if (!res.headersSent) return res.redirect(`${this.front()}/login?oauth_error=${encodeURIComponent(String(msg))}`);
    }
  }

  // Stubs for providers (Phase 3 will implement)
  @Public()
  @Get(['facebook', 'apple', 'microsoft', 'github'])
  providerNotReady(@Req() req: Request, @Res() res: Response) {
    const provider = req.path.split('/').pop();
    return res.redirect(`${this.front()}/login?oauth_error=${encodeURIComponent(`El inicio de sesión con ${provider} estará disponible en la siguiente fase.`)}`);
  }
}
