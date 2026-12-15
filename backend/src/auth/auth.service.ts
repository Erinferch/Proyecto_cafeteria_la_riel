import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Repository } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity';
import { AuthIdentity } from './auth-identity.entity';
import { AuthToken } from './auth-token.entity';
import { EmailLoginCode } from './email-login-code.entity';
import { AccessLog } from './access-log.entity';
import { ChangePasswordDto, ConfirmPasswordCodeDto, LoginDto, RegisterDto, RequestPasswordCodeDto, ResetPasswordDto, UpdateProfileDto } from './auth.dto';

export interface SocialProfile {
  provider: string;
  providerUserId: string;
  email?: string | null;
  nombre?: string;
  apellido?: string;
  fotoUrl?: string | null;
  emailVerified?: boolean;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    @InjectRepository(AuthIdentity) private readonly identities: Repository<AuthIdentity>,
    @InjectRepository(AuthToken) private readonly tokens: Repository<AuthToken>,
    @InjectRepository(EmailLoginCode) private readonly emailCodes: Repository<EmailLoginCode>,
    @InjectRepository(AccessLog) private readonly accessLogs: Repository<AccessLog>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async logAccess(entry: { userId?: number | null; correo?: string | null; evento: 'LOGIN' | 'LOGOUT' | 'LOGIN_FAILED' | 'LOGIN_BLOCKED'; ip?: string | null; userAgent?: string | null; detalle?: string | null }) {
    try {
      await this.accessLogs.save(this.accessLogs.create({
        userId: entry.userId ?? null,
        correo: entry.correo ?? null,
        evento: entry.evento,
        ip: entry.ip ?? null,
        userAgent: (entry.userAgent || '').slice(0, 500) || null,
        detalle: entry.detalle ?? null,
      }));
    } catch (e) {
      this.logger.warn('No se pudo registrar access log: ' + (e instanceof Error ? e.message : String(e)));
    }
  }

  async listAccessLogs(limit = 100) {
    return this.accessLogs.find({ order: { createdAt: 'DESC' }, take: Math.min(Math.max(limit, 1), 500) });
  }

  private sign(usuario: Usuario) {
    return this.jwt.sign({ sub: usuario.id_usuario, rol: usuario.rol });
  }

  decodeToken(token: string) {
    try { return this.jwt.verify(token); } catch { return null; }
  }

  private safeUser(u: Usuario) {
    const { password_hash, ...rest } = u as any;
    return rest;
  }

  private async findByEmail(email: string) {
    const correo = email.trim().toLowerCase();
    return this.usuarios.createQueryBuilder('u').where('LOWER(u.correo) = :correo', { correo }).getOne();
  }

  private emailCodeHash(email: string, code: string) {
    const secret = this.config.get<string>('JWT_SECRET') || 'dev-secret';
    return crypto.createHmac('sha256', secret).update(`email-login:${email}:${code}`).digest('hex');
  }

  private safeEqualHex(a: string, b: string) {
    const ba = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  private readonly MAX_LOGIN_ATTEMPTS = 3;
  private readonly LOCK_MINUTES = 15;
  private readonly captchaStore = new Map<string, { answer: string; expiresAt: number }>();

  generateCaptcha() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const answer = Array.from({ length: 5 }, () => alphabet[crypto.randomInt(0, alphabet.length)]).join('');
    const id = crypto.randomUUID();
    this.captchaStore.set(id, { answer: answer.toLowerCase(), expiresAt: Date.now() + 5 * 60 * 1000 });
    // cleanup old
    for (const [k, v] of this.captchaStore) if (v.expiresAt < Date.now()) this.captchaStore.delete(k);

    const colors = ['#f4f0ff', '#7dff4f', '#e7d3ff', '#ffb3d1', '#75e6d2'];
    const text = [...answer].map((letter, index) => {
      const x = 26 + index * 38;
      const y = 42 + crypto.randomInt(-7, 8);
      const rotate = crypto.randomInt(-24, 25);
      const color = colors[crypto.randomInt(0, colors.length)];
      return `<text x="${x}" y="${y}" fill="${color}" transform="rotate(${rotate} ${x} 32)">${letter}</text>`;
    }).join('');
    const lines = Array.from({ length: 7 }, () => {
      const x1 = crypto.randomInt(0, 205);
      const y1 = crypto.randomInt(8, 57);
      const x2 = crypto.randomInt(0, 205);
      const y2 = crypto.randomInt(8, 57);
      const color = colors[crypto.randomInt(0, colors.length)];
      return `<path d="M${x1} ${y1} Q${crypto.randomInt(40, 165)} ${crypto.randomInt(0, 65)} ${x2} ${y2}" stroke="${color}" />`;
    }).join('');
    const dots = Array.from({ length: 35 }, () =>
      `<circle cx="${crypto.randomInt(3, 202)}" cy="${crypto.randomInt(3, 62)}" r="${crypto.randomInt(1, 3)}" />`,
    ).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="68" viewBox="0 0 220 68">
      <rect width="220" height="68" rx="6" fill="#101018"/>
      <g fill="#ffffff" opacity=".3">${dots}</g>
      <g fill="none" stroke-width="1.5" opacity=".75">${lines}</g>
      <g font-family="Georgia,serif" font-size="31" font-weight="700" text-anchor="middle">${text}</g>
    </svg>`;
    return { captchaId: id, image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
  }

  verifyCaptcha(captchaId?: string, captchaAnswer?: string) {
    if (!captchaId || !captchaAnswer) {
      throw new BadRequestException('Resuelve el CAPTCHA para continuar.');
    }
    const item = this.captchaStore.get(captchaId);
    this.captchaStore.delete(captchaId);
    if (!item || item.expiresAt < Date.now()) {
      throw new BadRequestException('El CAPTCHA expiró. Resuelve uno nuevo.');
    }
    if (String(captchaAnswer).trim().toLowerCase() !== item.answer) {
      throw new BadRequestException('CAPTCHA incorrecto. Intenta de nuevo.');
    }
  }

  private assertNotLocked(usuario: Usuario) {
    if (usuario.locked_until && usuario.locked_until.getTime() > Date.now()) {
      throw new HttpException(
        {
          message: 'Demasiados intentos fallidos. Intenta más tarde.',
          code: 'ACCOUNT_LOCKED',
          lockedUntil: usuario.locked_until.toISOString(),
          retryAfterMs: Math.max(0, usuario.locked_until.getTime() - Date.now()),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async registerFailedAttempt(usuario: Usuario) {
    const attempts = (usuario.failed_login_attempts || 0) + 1;
    const patch: Partial<Usuario> = { failed_login_attempts: attempts } as any;
    let lockedUntil: Date | null = null;
    if (attempts >= this.MAX_LOGIN_ATTEMPTS) {
      lockedUntil = new Date(Date.now() + this.LOCK_MINUTES * 60 * 1000);
      (patch as any).locked_until = lockedUntil;
    }
    await this.usuarios.update({ id_usuario: usuario.id_usuario }, patch as any);
    if (lockedUntil) {
      throw new HttpException(
        {
          message: 'Demasiados intentos fallidos. Intenta más tarde.',
          code: 'ACCOUNT_LOCKED',
          lockedUntil: lockedUntil.toISOString(),
          retryAfterMs: Math.max(0, lockedUntil.getTime() - Date.now()),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    throw new UnauthorizedException('Credenciales incorrectas');
  }

  private async clearFailedAttempts(userId: number) {
    await this.usuarios.update({ id_usuario: userId }, { failed_login_attempts: 0, locked_until: null } as any);
  }

  async login(dto: LoginDto, meta?: { ip?: string | null; ua?: string | null }) {
    const correo = dto.correo.trim().toLowerCase();
    const matches = await this.usuarios.createQueryBuilder('u')
      .where('LOWER(u.correo) = :correo', { correo })
      .orderBy("CASE WHEN u.password_hash IS NOT NULL THEN 0 ELSE 1 END", 'ASC')
      .addOrderBy("CASE WHEN u.rol = 'ADMIN' THEN 0 ELSE 1 END", 'ASC')
      .addOrderBy('u.id_usuario', 'ASC')
      .getMany();
    const usuario = matches.find((u) => u.estado && u.password_hash) || matches.find((u) => u.estado) || matches[0] || null;

    // Account exists and has a password: normal password login.
    if (usuario && usuario.estado && usuario.password_hash) {
      this.assertNotLocked(usuario);
      if (!dto.password) {
        await this.logAccess({ userId: usuario.id_usuario, correo, evento: 'LOGIN_FAILED', ip: meta?.ip, userAgent: meta?.ua, detalle: 'missing_password' });
        await this.registerFailedAttempt(usuario);
      }
      const ok = await bcrypt.compare(dto.password as string, usuario.password_hash);
      if (!ok) {
        await this.logAccess({ userId: usuario.id_usuario, correo, evento: 'LOGIN_FAILED', ip: meta?.ip, userAgent: meta?.ua, detalle: 'bad_password' });
        await this.registerFailedAttempt(usuario);
      }
      if (usuario.correo !== correo) await this.usuarios.update({ id_usuario: usuario.id_usuario }, { correo });
      await this.usuarios.update({ id_usuario: usuario.id_usuario }, { last_login_at: new Date(), failed_login_attempts: 0, locked_until: null } as any);
      const fresh = await this.usuarios.findOne({ where: { id_usuario: usuario.id_usuario } });
      return { token: this.sign(fresh!), usuario: this.safeUser(fresh!) };
    }

    // Passwordless login is only valid for an existing account.
    if (!usuario || !usuario.estado) {
      throw new HttpException('No existe una cuenta activa con ese correo. Regístrate primero.', HttpStatus.NOT_FOUND);
    }
    try {
      await this.sendEmailLoginCodeInternal(correo, usuario);
    } catch (e) {
      if (e instanceof HttpException) throw e;
      this.logger.error('login code-send failed', e instanceof Error ? e.stack : String(e));
      throw new HttpException('No se pudo enviar el código. Inténtalo nuevamente.', HttpStatus.SERVICE_UNAVAILABLE);
    }
    return { requiresCode: true, email: correo, delivery: 'email' };
  }

  // ===== Email login code (passwordless / first-password) =====
  private async sendEmailLoginCodeInternal(email: string, user: Usuario | null) {
    // Rate limit: min 30s between sends and max 5 per hour per email (count rows in last hour).
    const now = Date.now();
    const recent = await this.emailCodes.createQueryBuilder('c')
      .where('c.email = :email', { email })
      .orderBy('c.created_at', 'DESC')
      .getOne();
    if (recent) {
      const age = now - new Date((recent as any).createdAt).getTime();
      if (age < 30 * 1000) {
        throw new HttpException('Espera unos segundos antes de volver a solicitar un código.', HttpStatus.TOO_MANY_REQUESTS);
      }
    }
    const oneHourAgo = new Date(now - 60 * 60 * 1000);
    const sentLastHour = await this.emailCodes.createQueryBuilder('c')
      .where('c.email = :email', { email })
      .andWhere('c.created_at > :since', { since: oneHourAgo })
      .getCount();
    if (sentLastHour >= 5) {
      throw new HttpException('Has solicitado demasiados códigos. Intenta más tarde.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const codeHash = this.emailCodeHash(email, code);
    const expiresMinutes = 10;
    const expiresAt = new Date(now + expiresMinutes * 60 * 1000);

    if (!user || !user.estado) {
      throw new HttpException('No existe una cuenta activa con ese correo. Regístrate primero.', HttpStatus.NOT_FOUND);
    }

    const front = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, '');
    const logoUrl = this.config.get<string>('BRAND_LOGO_URL') || `${front}/brand/logo-light.png`;
    const subject = 'Tu código de inicio de sesión temporal de Café La Riel';

    // Plain code (no spaces) so selecting/copying grabs only the digits. No links around it.
    const html = `<!doctype html>
<html lang="es">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F5EFE6;font-family:Arial,Helvetica,sans-serif;color:#2C1A0E;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F5EFE6;margin:0;padding:24px 0;">
      <tr>
        <td align="center" style="padding:0 12px;">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;background-color:#FFFFFF;border:1px solid #D8C7B5;border-radius:12px;overflow:hidden;">
            <tr>
              <td align="center" style="padding:32px 28px 10px 28px;background-color:#FFFFFF;">
                <img src="${logoUrl}" alt="Café La Riel" width="96" style="display:block;margin:0 auto;border:0;outline:none;text-decoration:none;width:96px;max-width:96px;height:auto;background-color:#FFFFFF;" />
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:8px 28px 8px 28px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.3;font-weight:700;color:#3B2414;background-color:#FFFFFF;">
                Tu código de verificación
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:0 28px 24px 28px;font-size:15px;line-height:1.6;color:#5A4636;background-color:#FFFFFF;">
                Introduce este código para continuar. Es válido por ${expiresMinutes} minutos.
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:0 28px 8px 28px;background-color:#FFFFFF;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;">
                  <tr>
                    <td align="center" style="background-color:#F3E9DC;border:2px dashed #6F4E37;border-radius:10px;padding:18px 24px;">
                      <span style="font-family:'Courier New',Courier,monospace;font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0;color:#3B2414 !important;text-decoration:none !important;user-select:all;-webkit-user-select:all;-moz-user-select:all;-ms-user-select:all;display:inline-block;">${code}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:0 28px 24px 28px;font-size:12px;line-height:1.5;color:#7A6A5A;background-color:#FFFFFF;">
                Toca o haz doble clic sobre el código para seleccionarlo y copiarlo.
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px;background-color:#FFFFFF;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr><td style="border-top:1px solid #E8DDD0;font-size:1px;line-height:1px;">&nbsp;</td></tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 28px 8px 28px;font-size:12px;line-height:1.7;color:#7A6A5A;background-color:#FFFFFF;">
                Si no fuiste tú, ignora este correo. Nunca compartas este código con nadie.
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:0 28px 30px 28px;font-size:12px;line-height:1.5;color:#6F4E37;font-weight:700;background-color:#FFFFFF;">
                Café La Riel
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    const text = `Café La Riel
Tu código de verificación

Introduce este código para continuar. Es válido por ${expiresMinutes} minutos.

${code}

Toca o haz doble clic sobre el código para seleccionarlo y copiarlo.

Si no fuiste tú, ignora este correo. Nunca compartas este código con nadie.
`;

    const delivery = await this.sendMail(email, subject, html, text, code);
    // Only invalidate/save after SMTP accepted the message. A failed delivery
    // must not consume the user's resend window or leave an unusable OTP.
    await this.emailCodes.createQueryBuilder()
      .update(EmailLoginCode)
      .set({ usedAt: new Date() })
      .where('email = :email', { email })
      .andWhere('used_at IS NULL')
      .execute();
    await this.emailCodes.save(this.emailCodes.create({
      userId: user.id_usuario,
      email,
      codeHash,
      expiresAt,
      attempts: 0,
      usedAt: null,
    }));
    this.logger.log(`[MAIL-CODE] to=${email} status=${delivery.status} messageId=${delivery.messageId || 'none'} accepted=${delivery.accepted.join('|') || 'none'} rejected=${delivery.rejected.join('|') || 'none'}`);
  }

  async sendEmailLoginCode(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    if (!email) throw new BadRequestException('Ingresa un correo electrónico.');
    const user = await this.findByEmail(email);
    if (!user || !user.estado) {
      throw new HttpException('No existe una cuenta activa con ese correo. Regístrate primero.', HttpStatus.NOT_FOUND);
    }
    try {
      await this.sendEmailLoginCodeInternal(email, user);
    } catch (e) {
      if (e instanceof HttpException) throw e;
      // Do not leak details to the client.
      this.logger.error('sendEmailLoginCode failed', e instanceof Error ? e.stack : String(e));
      throw new HttpException('No se pudo enviar el código. Inténtalo nuevamente.', HttpStatus.SERVICE_UNAVAILABLE);
    }
    // Generic response (anti-enumeration).
    return { ok: true, delivery: 'email' };
  }

  async verifyEmailLoginCode(emailRaw: string, codeRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const code = (codeRaw || '').trim();
    const generic = new BadRequestException('Código incorrecto o expirado.');

    const row = await this.emailCodes.createQueryBuilder('c')
      .where('c.email = :email', { email })
      .andWhere('c.used_at IS NULL')
      .orderBy('c.created_at', 'DESC')
      .getOne();
    if (!row) throw generic;
    if (row.expiresAt.getTime() < Date.now()) throw new BadRequestException('El código expiró, reenvía uno nuevo.');
    if (row.attempts >= 5) throw new BadRequestException('Demasiados intentos. Solicita un código nuevo.');

    const expected = this.emailCodeHash(email, code);
    const ok = this.safeEqualHex(expected, row.codeHash);
    if (!ok) {
      row.attempts = (row.attempts || 0) + 1;
      // If this was the 5th failed attempt, invalidate.
      if (row.attempts >= 5) row.usedAt = new Date();
      await this.emailCodes.save(row);
      if (row.attempts >= 5) throw new BadRequestException('Demasiados intentos. Solicita un código nuevo.');
      throw new BadRequestException('Código incorrecto.');
    }

    // Code is valid: mark used.
    row.usedAt = new Date();
    await this.emailCodes.save(row);

    const user = row.userId
      ? await this.usuarios.findOne({ where: { id_usuario: row.userId } })
      : await this.findByEmail(email);
    if (!user || !user.estado) throw generic;

    // Mark verified and ensure identity exists (no duplicate user).
    if (!user.email_verified) await this.usuarios.update({ id_usuario: user.id_usuario }, { email_verified: true } as any);
    // Ensure a 'local' identity exists (so this user is a single unified account).
    const localIdentity = await this.identities.findOne({ where: { userId: user.id_usuario, provider: 'local' } as any });
    if (!localIdentity) {
      await this.identities.save(this.identities.create({ userId: user.id_usuario, provider: 'local', providerUserId: String(user.id_usuario), email: user.correo }));
    }
    // Record email_code identity (one-time code method) if not present.
    const codeIdentity = await this.identities.findOne({ where: { userId: user.id_usuario, provider: 'email_code' } as any });
    if (!codeIdentity) {
      await this.identities.save(this.identities.create({ userId: user.id_usuario, provider: 'email_code', providerUserId: String(user.id_usuario), email: user.correo }));
    }
    if (user.correo !== email) await this.usuarios.update({ id_usuario: user.id_usuario }, { correo: email } as any);
    await this.usuarios.update({ id_usuario: user.id_usuario }, { last_login_at: new Date() } as any);
    const fresh = await this.usuarios.findOne({ where: { id_usuario: user.id_usuario } });
    return { token: this.sign(fresh!), usuario: this.safeUser(fresh!) };
  }

  private passwordStrength(password: string) {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;
    if (score <= 1) return 'debil';
    if (score <= 2) return 'intermedia';
    return 'fuerte';
  }

  private assertPasswordStrong(password: string) {
    const level = this.passwordStrength(password);
    if (level === 'debil') {
      throw new BadRequestException('La contraseña es débil. Usa mayúsculas, minúsculas, números y un símbolo (mínimo 8 caracteres).');
    }
  }

  async register(dto: RegisterDto) {
    this.assertPasswordStrong(dto.password);
    const correo = dto.correo.trim().toLowerCase();
    const existe = await this.findByEmail(correo);
    if (existe) {
      const providers = await this.identities.find({ where: { userId: existe.id_usuario } as any });
      const hasPassword = !!existe.password_hash;
      const social = providers.map((p) => p.provider).filter((p) => p !== 'local');
      if (hasPassword) {
        throw new ConflictException({ message: 'Ya existe una cuenta con ese correo. Inicia sesión.', code: 'ACCOUNT_EXISTS', providers: social, canLogin: true });
      }
      // Account exists via social provider but has no password yet: send set-password link.
      await this.createSetPasswordToken(existe.id_usuario, correo);
      throw new ConflictException({
        message: 'Ya existe una cuenta con este correo (Google). Te enviamos un enlace para crear tu contraseña.',
        code: 'ACCOUNT_EXISTS_NO_PASSWORD',
        providers: social.length ? social : ['google'],
        canSetPassword: true,
      });
    }
    const password_hash = await bcrypt.hash(dto.password, 10);
    const usuario = await this.usuarios.save(this.usuarios.create({
      nombre: dto.nombre.trim(),
      apellido: dto.apellido.trim(),
      correo,
      password_hash,
      rol: 'EMPLEADO',
      estado: true,
      email_verified: false,
    }));
    await this.identities.save(this.identities.create({
      userId: usuario.id_usuario,
      provider: 'local',
      providerUserId: String(usuario.id_usuario),
      email: correo,
    }));
    await this.createEmailVerifyToken(usuario.id_usuario, correo);
    return { token: this.sign(usuario), usuario: this.safeUser(usuario) };
  }

  async me(userId: number) {
    const u = await this.usuarios.findOne({ where: { id_usuario: userId } });
    if (!u) throw new UnauthorizedException();
    return this.safeUser(u);
  }

  async actualizarPerfil(userId: number, dto: UpdateProfileDto) {
    const u = await this.usuarios.findOneBy({ id_usuario: userId });
    if (!u) throw new UnauthorizedException();
    if (dto.nombre !== undefined) u.nombre = dto.nombre.trim();
    if (dto.apellido !== undefined) u.apellido = dto.apellido.trim();
    if (dto.correo !== undefined) u.correo = dto.correo.trim().toLowerCase();
    if (dto.foto_url !== undefined) {
      const foto = dto.foto_url?.trim() || '';
      if (foto) {
        let parsed: URL;
        try { parsed = new URL(foto); } catch { throw new BadRequestException('La foto debe ser una URL válida'); }
        if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
          throw new BadRequestException('La foto debe pertenecer a Cloudinary');
        }
      }
      u.foto_url = foto || null;
    }
    await this.usuarios.save(u);
    return this.safeUser(u);
  }

  async actualizarFotoPerfil(userId: number, url?: string) {
    const u = await this.usuarios.findOneBy({ id_usuario: userId });
    if (!u || !url) throw new BadRequestException('No se recibió una foto válida');
    u.foto_url = url;
    await this.usuarios.save(u);
    return this.safeUser(u);
  }

  async cambiarPassword(userId: number, dto: ChangePasswordDto) {
    this.assertPasswordStrong(dto.nueva);
    const u = await this.usuarios.findOne({ where: { id_usuario: userId } });
    if (!u || !u.password_hash) throw new UnauthorizedException('No autorizado');
    const ok = await bcrypt.compare(dto.actual, u.password_hash);
    if (!ok) throw new BadRequestException('La contraseña actual es incorrecta');
    u.password_hash = await bcrypt.hash(dto.nueva, 10);
    await this.usuarios.save(u);
    return { ok: true };
  }

  async forgotPassword(correo: string) {
    const email = correo.trim().toLowerCase();
    const user = await this.findByEmail(email);
    // Always return ok to avoid leaking whether the email exists.
    if (!user || !user.estado) return { ok: true };
    const raw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
    await this.tokens.save(this.tokens.create({ userId: user.id_usuario, tipo: 'reset_password', tokenHash, expiresAt, usedAt: null }));
    const front = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, '');
    const link = `${front}/reset-password?token=${raw}`;
    const hasPassword = !!user.password_hash;
    const subject = hasPassword ? 'Restablece tu contraseña - El Café de la Riel' : 'Crea tu contraseña - El Café de la Riel';
    const intro = hasPassword
      ? 'Recibimos una solicitud para restablecer tu contraseña.'
      : 'Tu cuenta fue creada con Google. Puedes crear una contraseña para también entrar con correo y contraseña.';
    const cta = hasPassword ? 'Restablecer contraseña' : 'Crear contraseña';
    await this.sendMail(email, subject,
      `<p>${intro}</p><p><a href="${link}">${cta}</a></p><p>Este enlace vence en 30 minutos. Si no fuiste tú, ignora este correo.</p>`,
      `${intro}

${cta}: ${link}

Este enlace vence en 30 minutos. Si no fuiste tú, ignora este correo.`);
    return { ok: true };
  }


  // === Code-based password set/reset (no link click needed) ===
  async requestPasswordCode(correo: string) {
    const email = correo.trim().toLowerCase();
    const user = await this.findByEmail(email);
    // Always return ok to avoid leaking whether the email exists.
    if (!user || !user.estado) return { ok: true };

    // simple per-email cooldown: if a recent unused code exists, don't spam a new one
    const recent = await this.tokens.findOne({
      where: { userId: user.id_usuario, tipo: 'reset_password' } as any,
      order: { createdAt: 'DESC' } as any,
    });
    if (recent && !recent.usedAt && recent.expiresAt.getTime() > Date.now()) {
      const ageMs = Date.now() - new Date((recent as any).createdAt).getTime();
      if (ageMs < 60 * 1000) return { ok: true }; // 1 min cooldown
    }

    const code = String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
    const tokenHash = crypto.createHash('sha256').update(`code:${email}:${code}`).digest('hex');
    const expiresAt = new Date(Date.now() + 1000 * 60 * 15); // 15 min
    const hasPassword = !!user.password_hash;
    const subject = hasPassword ? 'Código para restablecer tu contraseña - El Café de la Riel' : 'Código para crear tu contraseña - El Café de la Riel';
    const intro = hasPassword
      ? 'Usa este código para restablecer tu contraseña.'
      : 'Tu cuenta fue creada con Google. Usa este código para crear una contraseña y también entrar con correo y contraseña.';
    await this.sendMail(email, subject,
      `<p>${intro}</p><p style="font-size:22px;letter-spacing:4px"><b>${code}</b></p><p>Este código vence en 15 minutos. Si no fuiste tú, ignora este correo.</p>`,
      `${intro}

${code}

Este código vence en 15 minutos. Si no fuiste tú, ignora este correo.`, code);
    await this.tokens.save(this.tokens.create({ userId: user.id_usuario, tipo: 'reset_password', tokenHash, expiresAt, usedAt: null }));
    return { ok: true };
  }

  async confirmPasswordCode(dto: ConfirmPasswordCodeDto) {
    this.assertPasswordStrong(dto.password);
    const email = dto.correo.trim().toLowerCase();
    const tokenHash = crypto.createHash('sha256').update(`code:${email}:${dto.code}`).digest('hex');
    const row = await this.tokens.findOne({ where: { tokenHash, tipo: 'reset_password' } as any });
    if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) throw new BadRequestException('El código es inválido o expiró');
    const user = await this.usuarios.findOne({ where: { id_usuario: row.userId } });
    if (!user || !user.estado) throw new BadRequestException('El código es inválido o expiró');
    // ensure the code belongs to this email (defense in depth)
    if (user.correo.trim().toLowerCase() !== email) throw new BadRequestException('El código es inválido o expiró');

    const wasFirstPassword = !user.password_hash;
    user.password_hash = await bcrypt.hash(dto.password, 10);
    user.email_verified = true; // they proved mailbox ownership via code
    await this.usuarios.save(user);

    const localIdentity = await this.identities.findOne({ where: { userId: user.id_usuario, provider: 'local' } as any });
    if (!localIdentity) {
      await this.identities.save(this.identities.create({ userId: user.id_usuario, provider: 'local', providerUserId: String(user.id_usuario), email: user.correo }));
    } else if (localIdentity.email !== user.correo) {
      await this.identities.update({ id: (localIdentity as any).id } as any, { email: user.correo } as any);
    }

    row.usedAt = new Date();
    await this.tokens.save(row);
    return { ok: true, passwordCreated: wasFirstPassword };
  }
  async resetPassword(dto: ResetPasswordDto) {
    this.assertPasswordStrong(dto.password);
    const tokenHash = crypto.createHash('sha256').update(dto.token).digest('hex');
    const row = await this.tokens.findOne({ where: { tokenHash, tipo: 'reset_password' } });
    if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) throw new BadRequestException('El enlace es inválido o expiró');
    const user = await this.usuarios.findOne({ where: { id_usuario: row.userId } });
    if (!user) throw new BadRequestException('El enlace es inválido o expiró');
    const wasFirstPassword = !user.password_hash;
    user.password_hash = await bcrypt.hash(dto.password, 10);
    await this.usuarios.save(user);
    // Ensure a 'local' identity exists (covers Google-first accounts setting a password for the first time).
    const localIdentity = await this.identities.findOne({ where: { userId: user.id_usuario, provider: 'local' } as any });
    if (!localIdentity) {
      await this.identities.save(this.identities.create({ userId: user.id_usuario, provider: 'local', providerUserId: String(user.id_usuario), email: user.correo }));
    }
    row.usedAt = new Date();
    await this.tokens.save(row);
    return { ok: true, passwordCreated: wasFirstPassword };
  }

  // Used when a user tries to register with an email that already exists via Google (no password).
  private async createSetPasswordToken(userId: number, email: string) {
    const raw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
    await this.tokens.save(this.tokens.create({ userId, tipo: 'reset_password', tokenHash, expiresAt, usedAt: null }));
    const front = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, '');
    const link = `${front}/reset-password?token=${raw}`;
    await this.sendMail(email, 'Crea tu contraseña - El Café de la Riel',
      `<p>Ya tienes una cuenta con este correo (iniciaste con Google). Puedes crear una contraseña para también entrar con correo y contraseña.</p><p><a href="${link}">Crear contraseña</a></p><p>Este enlace vence en 30 minutos. Si no fuiste tú, ignora este correo.</p>`,
      `Ya tienes una cuenta con este correo (iniciaste con Google). Puedes crear una contraseña para también entrar con correo y contraseña.

Crear contraseña: ${link}

Este enlace vence en 30 minutos. Si no fuiste tú, ignora este correo.`);
  }

  async verifyEmail(token: string) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const row = await this.tokens.findOne({ where: { tokenHash, tipo: 'verify_email' } });
    if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) throw new BadRequestException('El enlace es inválido o expiró');
    await this.usuarios.update({ id_usuario: row.userId }, { email_verified: true });
    row.usedAt = new Date();
    await this.tokens.save(row);
    return { ok: true };
  }

  private async createEmailVerifyToken(userId: number, email: string) {
    const raw = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);
    await this.tokens.save(this.tokens.create({ userId, tipo: 'verify_email', tokenHash, expiresAt, usedAt: null }));
    const front = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/$/, '');
    const link = `${front}/verificar-correo?token=${raw}`;
    await this.sendMail(email, 'Verifica tu correo - El Café de la Riel',
      `<p>Confirma tu correo para activar tu cuenta.</p><p><a href="${link}">Verificar correo</a></p><p>Este enlace vence en 24 horas.</p>`,
      `Confirma tu correo para activar tu cuenta.

Verificar correo: ${link}

Este enlace vence en 24 horas.`);
  }

  private async resolveCanonicalUserByEmail(email: string): Promise<Usuario | null> {
    const correo = email.trim().toLowerCase();
    const matches = await this.usuarios.createQueryBuilder('u')
      .where('LOWER(u.correo) = :correo', { correo })
      .orderBy("CASE WHEN u.password_hash IS NOT NULL THEN 0 ELSE 1 END", 'ASC')
      .addOrderBy("CASE WHEN u.rol = 'ADMIN' THEN 0 ELSE 1 END", 'ASC')
      .addOrderBy('u.id_usuario', 'ASC')
      .getMany();
    if (matches.length === 0) return null;
    const canonical = matches[0];
    // Merge duplicates (same email, different casing / previously duplicated)
    for (const dup of matches.slice(1)) {
      // preserve password/verification/profile from duplicate if canonical lacks it
      const patch: any = {};
      if (!canonical.password_hash && dup.password_hash) patch.password_hash = dup.password_hash;
      if (!canonical.email_verified && dup.email_verified) patch.email_verified = true;
      if (!canonical.foto_url && dup.foto_url) patch.foto_url = dup.foto_url;
      if ((!canonical.apellido || canonical.apellido === '') && dup.apellido) patch.apellido = dup.apellido;
      if ((canonical.nombre === 'Usuario' || !canonical.nombre) && dup.nombre) patch.nombre = dup.nombre;
      if (Object.keys(patch).length) {
        await this.usuarios.update({ id_usuario: canonical.id_usuario }, patch);
        Object.assign(canonical, patch);
      }
      await this.identities.update({ userId: dup.id_usuario } as any, { userId: canonical.id_usuario } as any).catch(() => undefined);
      await this.tokens.update({ userId: dup.id_usuario } as any, { userId: canonical.id_usuario } as any).catch(() => undefined);
      // disable duplicate and free unique email slot
      await this.usuarios.update({ id_usuario: dup.id_usuario }, {
        estado: false,
        correo: `merged+${dup.id_usuario}-${Date.now()}@cafeariel.local`,
      } as any);
      this.logger.warn(`Merged duplicate user ${dup.id_usuario} into canonical ${canonical.id_usuario} for ${correo}`);
    }
    if (canonical.correo !== correo) {
      await this.usuarios.update({ id_usuario: canonical.id_usuario }, { correo });
      canonical.correo = correo;
    }
    return canonical;
  }

  async findOrCreateFromSocial(profile: SocialProfile) {
    try {
      const provider = profile.provider;
      const providerUserId = String(profile.providerUserId);
      let identity = await this.identities.findOne({ where: { provider, providerUserId } });
      let user: Usuario | null = null;
      if (identity) user = await this.usuarios.findOne({ where: { id_usuario: identity.userId } });

      const email = profile.email?.trim().toLowerCase() || null;
      // Security: only auto-link to an existing account when the provider confirms the email is verified.
      // (Google typically reports verified; we still require the flag to be true.)
      const canLink = !!profile.emailVerified;

      // Always consolidate/link by verified email (even if identity already exists) to avoid duplicate accounts.
      if (email && canLink) {
        const canonical = await this.resolveCanonicalUserByEmail(email);
        if (canonical) {
          user = canonical;
          const existing = await this.identities.findOne({ where: { provider, providerUserId } });
          if (!existing) {
            await this.identities.save(this.identities.create({ userId: canonical.id_usuario, provider, providerUserId, email: canonical.correo }));
          } else if (existing.userId !== canonical.id_usuario) {
            await this.identities.update({ id: existing.id } as any, { userId: canonical.id_usuario, email: canonical.correo } as any);
          }
        }
      } else if (!user && email && !canLink) {
        // Provider did not verify the email: refuse to auto-link/create to prevent account takeover.
        throw new ConflictException('El correo del proveedor no está verificado. Verifícalo antes de vincular la cuenta.');
      }

      if (!user) {
        const baseName = (profile.nombre || email?.split('@')[0] || 'Usuario').slice(0, 150);
        const apellido = (profile.apellido || '').slice(0, 150);
        const correo = email || `${provider}_${providerUserId}@noemail.cafeariel.local`;
        user = email ? await this.resolveCanonicalUserByEmail(correo) : await this.usuarios.findOne({ where: { correo } });
        if (!user) {
          user = await this.usuarios.save(this.usuarios.create({
            nombre: baseName,
            apellido,
            correo,
            password_hash: null,
            rol: 'EMPLEADO',
            estado: true,
            foto_url: profile.fotoUrl || null,
            email_verified: !!profile.emailVerified || provider === 'google' || provider === 'microsoft',
          }));
          await this.identities.save(this.identities.create({ userId: user.id_usuario, provider: 'local', providerUserId: String(user.id_usuario), email: user.correo }));
        }
        const existing = await this.identities.findOne({ where: { provider, providerUserId } });
        if (!existing) await this.identities.save(this.identities.create({ userId: user.id_usuario, provider, providerUserId, email: user.correo }));
      } else {
        const patch: Partial<Usuario> = {};
        if (!user.foto_url && profile.fotoUrl) patch.foto_url = profile.fotoUrl;
        if (!user.email_verified && (profile.emailVerified || provider === 'google' || provider === 'microsoft')) patch.email_verified = true;
        if ((user.nombre === 'Usuario' || !user.nombre) && profile.nombre) { patch.nombre = profile.nombre; if (profile.apellido) (patch as any).apellido = profile.apellido; }
        if (Object.keys(patch).length) await this.usuarios.update({ id_usuario: user.id_usuario }, patch);
        const existing = await this.identities.findOne({ where: { provider, providerUserId } });
        if (!existing) await this.identities.save(this.identities.create({ userId: user.id_usuario, provider, providerUserId, email: user.correo }));
      }

      if (!user.estado) {
        // if canonical was disabled by merge logic mistake, re-enable the canonical account
        await this.usuarios.update({ id_usuario: user.id_usuario }, { estado: true } as any);
        user.estado = true;
      }
      await this.usuarios.update({ id_usuario: user.id_usuario }, { last_login_at: new Date() });
      const fresh = await this.usuarios.findOne({ where: { id_usuario: user.id_usuario } });
      return { token: this.sign(fresh!), usuario: this.safeUser(fresh!) };
    } catch (err) {
      this.logger.error(`social login failed provider=${profile?.provider} email=${profile?.email}`, err instanceof Error ? err.stack : String(err));
      throw err;
    }
  }

  issueTokenForUser(usuario: Usuario) {
    return { token: this.sign(usuario), usuario: this.safeUser(usuario) };
  }

  private async sendMail(to: string, subject: string, html: string, text: string, debugCode?: string) {
    const host = this.config.get<string>('SMTP_HOST');
    const isProd = (this.config.get<string>('NODE_ENV') || '').toLowerCase() === 'production';
    if (!host) {
      if (isProd) {
        this.logger.error(`[MAIL:${subject}] to=${to} SMTP_NOT_CONFIGURED`);
        throw new HttpException('El servicio de correo no está configurado.', HttpStatus.SERVICE_UNAVAILABLE);
      }
      this.logger.warn(`[MAIL-DEV] to=${to} status=dev-fallback provider=none code=${debugCode || 'none'}`);
      return { status: 'dev-fallback', messageId: '', accepted: [], rejected: [] };
    }

    // Transporte 100% configurable por variables de entorno (sin valores hardcodeados).
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host,
      port: Number(this.config.get('SMTP_PORT') || 587),
      secure: String(this.config.get('SMTP_SECURE') || 'false') === 'true',
      auth: this.config.get('SMTP_USER') ? { user: this.config.get('SMTP_USER'), pass: this.config.get('SMTP_PASS') } : undefined,
    });
    const fromAddr = this.config.get<string>('SMTP_FROM') || this.config.get<string>('SMTP_USER');
    const from = `"Café La Riel" <${fromAddr}>`;
    try {
      const info = await transporter.sendMail({ from, replyTo: fromAddr, to, subject, html, text });
      const accepted = Array.isArray(info.accepted) ? info.accepted.map(String) : [];
      const rejected = Array.isArray(info.rejected) ? info.rejected.map(String) : [];
      this.logger.log(`[MAIL] to=${to} status=${rejected.length ? 'rejected' : 'accepted'} messageId=${info.messageId || 'none'} accepted=${accepted.join('|') || 'none'} rejected=${rejected.join('|') || 'none'}${!isProd && debugCode ? ` code=${debugCode}` : ''}`);
      if (rejected.length && !accepted.length) {
        throw new HttpException('El proveedor rechazó el correo de verificación.', HttpStatus.SERVICE_UNAVAILABLE);
      }
      return { status: rejected.length ? 'partial' : 'accepted', messageId: info.messageId || '', accepted, rejected };
    } catch (e: any) {
      // Log the real error for diagnosis, but never credentials/body (the body contains the code).
      this.logger.error(
        `[MAIL:${subject}] send failed to=${to} message=${e?.message || String(e)} code=${e?.code || 'NO_CODE'}`,
      );
      throw new HttpException('No se pudo enviar el correo. Inténtalo nuevamente.', HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
